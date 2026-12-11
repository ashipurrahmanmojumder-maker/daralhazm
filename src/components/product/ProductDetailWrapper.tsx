"use client";

import ProductDetail from "./ProductDetail";
import type { CatalogProduct } from "@/src/lib/product-experience";

export default function ProductDetailWrapper(props: { slug: string; initialProduct?: CatalogProduct; fixture?: CatalogProduct; fixtures?: CatalogProduct[] }) {
  return <ProductDetail {...props} />;
}
