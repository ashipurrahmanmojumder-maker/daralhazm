import { deploymentEnvironment } from "@/src/lib/deployment-environment.mjs";
import { prisma } from "@/src/lib/db";
import { pingPreviewValkey } from "@/src/lib/preview-valkey";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const origin = "https://daralhazm-protected-preview.onrender.com";

function portablePreview() {
  try {
    return deploymentEnvironment() === "preview" &&
      process.env.APP_DEPLOYMENT_ENV === "preview" &&
      !process.env.VERCEL && !process.env.VERCEL_ENV &&
      process.env.NODE_ENV === "production" &&
      process.env.APP_URL === origin &&
      process.env.NEXT_PUBLIC_URL === origin &&
      process.env.SEO_INDEXING_ENABLED !== "true";
  } catch {
    return false;
  }
}

async function readiness(check: () => Promise<unknown>): Promise<"ready" | "unavailable"> {
  try {
    await check();
    return "ready";
  } catch {
    return "unavailable";
  }
}

export async function GET() {
  // The existing mandatory Basic-auth ingress protects this route; the
  // standalone Next.js listener is bound to loopback by the startup wrapper.
  if (!portablePreview()) return new Response(null, { status: 404, headers });

  const [postgresql, valkey, authConfiguration] = await Promise.all([
    readiness(() => prisma.product.findFirst({ where: { status: "active" }, select: { id: true } })),
    readiness(() => pingPreviewValkey()),
    readiness(async () => {
      if (Buffer.byteLength(process.env.CSRF_COOKIE_SECRET ?? "") < 32) {
        throw new Error("Authentication configuration unavailable");
      }
      // Verify the authentication tables can be read, without creating or
      // rotating sessions, checking passwords, or returning any record.
      await prisma.user.findFirst({ select: { id: true } });
      await prisma.session.findFirst({ select: { id: true } });
    }),
  ]);
  const ready = postgresql === "ready" && valkey === "ready" && authConfiguration === "ready";
  return Response.json({
    status: ready ? "ready" : "unavailable",
    postgresql, valkey, authConfiguration,
  }, { status: ready ? 200 : 503, headers });
}
