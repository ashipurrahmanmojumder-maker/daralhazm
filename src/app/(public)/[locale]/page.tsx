import { routeLocale, type LocaleParams } from "@/src/i18n/server";
import { indexingOrigin } from "@/src/i18n/indexing";
import { serializeJsonLd, storefrontGraph } from "@/src/i18n/structured-data";
import { readRequiredStorefrontContent } from "@/src/lib/storefront-read";
import { prisma } from "@/src/lib/db";
import PerfumeHome from "@/src/components/home/PerfumeHome";
import { PERFUME_PREVIEW_ENABLED } from "@/src/config/perfumePreview";
import { previewProducts } from "@/src/data/perfumePreview";
import { resolvePreviewProductImages } from "@/src/lib/storefrontImages";
import type { Product } from "@/src/types";
import { productImageOrder } from "@/src/lib/product-gallery-db";

export const dynamic = "force-dynamic";


export default async function HomePage({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  if (PERFUME_PREVIEW_ENABLED) {
    return <PerfumeHome locale={locale} products={resolvePreviewProductImages(previewProducts)} preview />;
  }

  const catalog = await readRequiredStorefrontContent("home-catalog", () => prisma.product.findMany({
    where: { status: "active" },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    take: 4,
    select: {
      id: true, name: true, slug: true, description: true, shortDescription: true,
      price: true, compareAtPrice: true, featuredImage: true, featuredGalleryImageId: true,
      category: true, subcategory: true, tags: true, quantity: true, featured: true,
      status: true, sku: true, hasVariants: true,
      images: { orderBy: productImageOrder, select: { id: true, url: true, publicId: true, altEn: true, altAr: true } },
    },
  }));
  const products: Product[] = catalog.map(({ featuredGalleryImageId, ...product }) => {
    const selected = product.images.findIndex((image) => image.id === featuredGalleryImageId);
    return {
      ...product,
      featuredImage: selected >= 0 ? selected : product.featuredImage,
      sku: product.sku ?? "",
      Review: [],
      selectedVariants: {},
    };
  });

  const origin = indexingOrigin();
  return <>
    {origin && locale === "en" && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(storefrontGraph(origin)) }} />}
    <PerfumeHome locale={locale} products={products} preview={false} />
  </>;
}
