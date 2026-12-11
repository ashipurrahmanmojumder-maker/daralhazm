import ProductDetailWrapper from "@/src/components/product/ProductDetailWrapper";
import type { CatalogProduct } from "@/src/lib/product-experience";

export default function ProductDetailPage(props: { slug: string; initialProduct?: CatalogProduct; fixture?: CatalogProduct; fixtures?: CatalogProduct[] }) {
  return <ProductDetailWrapper {...props} />;
}
