import { prisma } from "@/src/lib/db";
import PerfumeHome from "@/src/components/home/PerfumeHome";
import { PERFUME_PREVIEW_ENABLED } from "@/src/config/perfumePreview";
import { previewProducts } from "@/src/data/perfumePreview";
import { resolvePreviewProductImages } from "@/src/lib/storefrontImages";
import type { Product } from "@/src/types";
import { productImageOrder } from "@/src/lib/product-gallery-db";

export const dynamic = "force-dynamic";

// --- Loader ---
export default async function HomePage() {
  let products: Product[];

  if (PERFUME_PREVIEW_ENABLED) {
    products = resolvePreviewProductImages(previewProducts);
  } else {
    const realProducts = await prisma.product.findMany({
      where: {
        status: "active",
      },
      take: 10,
      include: {
        images: { orderBy: productImageOrder },
        Review: {
          select: {
            rating: true,
            id: true,
            comment: true,
            createdAt: true,
            user: true,
          },
        },
      },
    });
    products = JSON.parse(JSON.stringify(realProducts));
  }

  return <PerfumeHome products={products} preview={PERFUME_PREVIEW_ENABLED} />;
}
