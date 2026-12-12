import { prisma } from "@/src/lib/db";
import { readRequiredStorefrontContent } from "@/src/lib/storefront-read";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET() {
  if (process.env.VERCEL_ENV !== "preview") {
    return new Response(null, { status: 404, headers });
  }

  try {
    await readRequiredStorefrontContent("public-catalog", () =>
      prisma.product.findFirst({ where: { status: "active" }, select: { id: true } }),
    );
    return Response.json({ status: "ready" }, { headers });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
