import { createHash, randomUUID } from "node:crypto";
import { verifyCsrf } from "@/src/lib/csrf";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { rateLimit } from "@/src/lib/ratelimit";
import { prisma } from "@/src/lib/db";
import { isDevelopmentMediaId, isMediaPurpose, matchesImageHeader, maxMediaBytes } from "@/src/lib/media-upload";

export const runtime = "nodejs";
const maxRequestBytes = maxMediaBytes + 16 * 1024;

async function readUpload(request: Request) {
  const contentType = request.headers.get("content-type");
  if (!contentType?.startsWith("multipart/form-data;")) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxRequestBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
    return await new Response(Buffer.concat(chunks), { headers: { "content-type": contentType } }).formData();
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  try {
    if (!(await verifyCsrf())) return Response.json({ error: "Request verification failed." }, { status: 403 });
    const userId = await getSessionUserId();
    if (!userId) return Response.json({ error: "Sign in to manage media." }, { status: 401 });
    if ((await isAdmin(userId)).role !== "ADMIN") return Response.json({ error: "Administrator access required." }, { status: 403 });

    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    const key = process.env.CLOUDINARY_API_KEY;
    const secret = process.env.CLOUDINARY_API_SECRET;
    if (process.env.NODE_ENV !== "development" || process.env.VERCEL || process.env.VERCEL_ENV ||
        process.env.CLOUDINARY_DEVELOPMENT_UPLOADS !== "true" || cloud !== "jirrofai" || !key || !secret) {
      return Response.json({ error: "Development media uploads are disabled or unconfigured." }, { status: 503 });
    }
    if (!(await rateLimit(`media-upload:${userId}`, 20, "5 m"))) {
      return Response.json({ error: "Too many uploads. Try again later." }, { status: 429 });
    }

    const form = await readUpload(request);
    const purpose = form?.get("purpose");
    const file = form?.get("file");
    if (!isMediaPurpose(purpose) || !(file instanceof File) || file.size === 0 || file.size > maxMediaBytes ||
        !matchesImageHeader(file.type, new Uint8Array(await file.slice(0, 12).arrayBuffer()))) {
      return Response.json({ error: "Choose a JPEG, PNG or WebP image up to 4 MiB." }, { status: 400 });
    }

    const publicId = `daralhazm/development/${purpose}/${randomUUID()}`;
    const signed = {
      allowed_formats: "jpg,jpeg,png,webp",
      overwrite: "false",
      public_id: publicId,
      timestamp: String(Math.floor(Date.now() / 1000)),
    };
    const signatureInput = Object.entries(signed).sort(([left], [right]) => left.localeCompare(right))
      .map(([name, value]) => `${name}=${value}`).join("&");
    const signature = createHash("sha256").update(signatureInput + secret).digest("hex");
    const upload = new FormData();
    for (const [name, value] of Object.entries(signed)) upload.set(name, value);
    upload.set("signature", signature);
    upload.set("api_key", key);
    upload.set("file", file, "upload");

    const result = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
      method: "POST", body: upload, redirect: "error", signal: AbortSignal.timeout(30000),
    });
    if (!result.ok) return Response.json({ error: "Media provider rejected the upload." }, { status: 502 });
    const data = await result.json();
    const format = ["jpg", "jpeg", "png", "webp"].includes(data.format) ? data.format : null;
    if (!isDevelopmentMediaId(data.public_id, purpose) || data.public_id !== publicId ||
        typeof data.asset_id !== "string" || !/^[0-9a-f]{32}$/i.test(data.asset_id) ||
        data.resource_type !== "image" || !format ||
        !Number.isSafeInteger(data.version) || data.version <= 0 ||
        !Number.isInteger(data.width) || data.width <= 0 || data.width > 2147483647 ||
        !Number.isInteger(data.height) || data.height <= 0 || data.height > 2147483647 ||
        !Number.isInteger(data.bytes) || data.bytes <= 0 || data.bytes > maxMediaBytes) {
      return Response.json({ error: "Media provider returned an unexpected asset." }, { status: 502 });
    }
    const url = `https://res.cloudinary.com/${cloud}/image/upload/v${data.version}/${publicId}.${format}`;
    await prisma.mediaAsset.create({
      data: {
        cloudName: cloud, publicId, providerAssetId: data.asset_id.toLowerCase(),
        version: BigInt(data.version), secureUrl: url, format,
        width: data.width, height: data.height, bytes: data.bytes,
        sha256: createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex"),
        uploadedById: userId,
      },
    });
    return Response.json({ public_id: publicId, secure_url: url }, { status: 201 });
  } catch {
    return Response.json({ error: "Media upload is temporarily unavailable." }, { status: 503 });
  }
}
