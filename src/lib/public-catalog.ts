import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import { isPlaceholderDatabase } from "./environment";
import { productImageOrder } from "./product-gallery-db";
import { categoryAliases, type CatalogProduct } from "./product-experience";
import { readRequiredStorefrontContent } from "./storefront-read";

const fields = {
  id: true, name: true, slug: true, description: true, shortDescription: true,
  price: true, compareAtPrice: true, featuredImage: true, featuredGalleryImageId: true,
  category: true, subcategory: true, tags: true, quantity: true, featured: true,
  status: true, sku: true, hasVariants: true, createdAt: true,
  seoTitle: true, seoDescription: true,
  variantOptions: { select: { id: true, name: true, values: true } },
  images: { orderBy: productImageOrder, select: { id: true, url: true, altEn: true, altAr: true } },
} as const;

type CatalogRow = Awaited<ReturnType<typeof queryCatalog>>[number];
function toPublicProduct({ featuredGalleryImageId, ...row }: CatalogRow): CatalogProduct {
  const featured = row.images.findIndex(image => image.id === featuredGalleryImageId);
  return { ...row, createdAt: row.createdAt.toISOString(), sku: row.sku ?? "",
    featuredImage: featured >= 0 ? featured : row.featuredImage, Review: [], selectedVariants: {} };
}

function queryCatalog(collection?: string, slug?: string) {
  const aliases = collection ? categoryAliases[collection] : undefined;
  return prisma.product.findMany({
    where: { status: "active", NOT: { slug: { endsWith: "-preview", mode: "insensitive" } },
      ...(aliases && { category: { in: aliases, mode: "insensitive" } }),
      ...(slug && { slug }),
    },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    take: slug ? 1 : 24,
    select: fields,
  });
}

export const readPublicCatalog = cache(async (collection?: string, slug?: string) =>
  isPlaceholderDatabase() ? [] : (await readRequiredStorefrontContent("public-catalog", () =>
    queryCatalog(collection, slug))).map(toPublicProduct));
