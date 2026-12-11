import { prisma } from "@/src/lib/db";
import { productImageOrder } from "@/src/lib/product-gallery-db";
import { merchantSourceLimit, renderMerchantFeed } from "@/src/lib/merchant/feed";
import { merchantFeedOrigin, merchantRelease } from "@/src/lib/merchant/release";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  const origin = merchantFeedOrigin(filename, merchantRelease);
  if (!origin) return new Response(null, { status: 404, headers });
  const ids = Object.keys(merchantRelease.offers).sort();
  try {
    if (ids.length > merchantSourceLimit) throw new Error("Merchant source must be split");
    const rows = [];
    for (let offset = 0; offset < ids.length; offset += 200) {
      const page = await prisma.product.findMany({
        where: { id: { in: ids.slice(offset, offset + 200) }, status: "active" },
        orderBy: { id: "asc" },
        select: {
          id: true, slug: true, status: true, name: true, shortDescription: true,
          category: true, subcategory: true, quantity: true, price: true, compareAtPrice: true,
          hasVariants: true, featuredImage: true, featuredGalleryImageId: true,
          images: { orderBy: productImageOrder, select: { id: true, url: true } },
        },
      });
      rows.push(...page.map(({ featuredGalleryImageId, ...row }) => {
        const featured = row.images.findIndex(image => image.id === featuredGalleryImageId);
        return { ...row, featuredImage: featured < 0 ? row.featuredImage : featured };
      }));
    }
    const feed = renderMerchantFeed({ origin, locale: "en", now: new Date(), rows, approved: merchantRelease.offers });
    const skipped = feed.skipped + ids.length - rows.length;
    if (skipped) console.warn("[merchant-feed] Reviewed offers excluded", { count: skipped });
    if (!feed.count) throw new Error("No eligible offers");
    return new Response(feed.xml, { headers: { ...headers, "Content-Type": "application/rss+xml; charset=utf-8" } });
  } catch {
    console.warn("[merchant-feed] Feed generation failed");
    return new Response(null, { status: 503, headers: { ...headers, "Retry-After": "900" } });
  }
}
