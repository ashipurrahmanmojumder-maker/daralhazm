import { PERFUME_PREVIEW_ENABLED } from "@/src/config/perfumePreview";
import {
  perfumeCategories,
  previewProducts as developmentProducts,
} from "@/src/data/perfumePreview";
import { resolvePreviewProductImages } from "@/src/lib/storefrontImages";
import ProductsClient from "./ProductsClient";

export default function ProductsPage() {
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
    />
  );
}
