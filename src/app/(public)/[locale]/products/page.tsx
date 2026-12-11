import type { Metadata } from "next";
import { PERFUME_PREVIEW_ENABLED } from "@/src/config/perfumePreview";
import {
  perfumeCategories,
  previewProducts as developmentProducts,
} from "@/src/data/perfumePreview";
import { resolvePreviewProductImages } from "@/src/lib/storefrontImages";
import ProductsClient from "./ProductsClient";
import { readPublicCatalog } from "@/src/lib/public-catalog";
import { hasCatalogFilters } from "@/src/i18n/indexing";
import { languagePath } from "@/src/i18n/locale";
import { routeLocale, type LocaleParams } from "@/src/i18n/server";

export async function generateMetadata({ params, searchParams }: LocaleParams & { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const query = new URLSearchParams(Object.keys(await searchParams).map(key => [key, ""]));
  if (hasCatalogFilters(query)) {
    return { robots: { index: false, follow: false }, alternates: { canonical: languagePath(await routeLocale(params), "/products") } };
  }
  return PERFUME_PREVIEW_ENABLED ? { robots: { index: false, follow: false } } : {};
}

export default async function ProductsPage() {
  const previewProducts = PERFUME_PREVIEW_ENABLED
    ? resolvePreviewProductImages(developmentProducts)
    : undefined;
  const previewCategories = PERFUME_PREVIEW_ENABLED
    ? perfumeCategories.map((category) => ({
        id: category.href.split("?category=")[1],
        name: category.name,
        subcategories: [],
      }))
    : undefined;

  return (
    <ProductsClient
      previewProducts={previewProducts}
      previewCategories={previewCategories}
      initialProducts={previewProducts ? undefined : await readPublicCatalog()}
    />
  );
}
