import { notFound } from "next/navigation";
import { PERFUME_PREVIEW_ENABLED } from "@/src/config/perfumePreview";
import { previewProducts } from "@/src/data/perfumePreview";
import { resolvePreviewProductImages } from "@/src/lib/storefrontImages";

import ProductDetailPage from "./productsDetails";
import { readPublicCatalog } from "@/src/lib/public-catalog";
import type { Metadata } from "next";
import { routeLocale } from "@/src/i18n/server";
import { translator } from "@/src/i18n/messages";
import { storefrontMetadata } from "@/src/i18n/seo";
import { indexingOrigin } from "@/src/i18n/indexing";
import { productGraph, serializeJsonLd } from "@/src/i18n/structured-data";

// Updated interface for Next.js 15 - params is now a Promise
interface ProductPageProps {
  params: Promise<{ slug: string; locale: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, routeLocale(params)]);
  const t = translator(locale);
  const path = "/products/" + encodeURIComponent(slug);
  const base = storefrontMetadata(locale, path);
  const fixture = previewProducts.find((product) => product.slug === slug);
  if (fixture) return { ...base, title: PERFUME_PREVIEW_ENABLED ? fixture.name : t("Product Details"), robots: { index: false, follow: false } };

  const [product] = await readPublicCatalog(undefined, slug);
  if (!product) return { ...base, title: t("Product Details"), robots: { index: false, follow: false } };
  const description = (locale === "en" && (product.seoDescription?.trim() || product.shortDescription)) || t("View product details");
  const title = (locale === "en" && product.seoTitle?.trim()) || product.name;
  return {
    ...base,
    title,
    description,
    openGraph: {
      ...base.openGraph, title, description,
      images: product.images?.map((image: { url: string }) => image.url),
    },
  };
}

export default async function ProductLayout({ params }: ProductPageProps) {
  // Await the params Promise to get the slug
  const resolvedParams = await params;
  const { slug } = resolvedParams;

  const fixture = previewProducts.find((product) => product.slug === slug);
  if (fixture && !PERFUME_PREVIEW_ENABLED) notFound();
  const candidates = fixture ? resolvePreviewProductImages(previewProducts) : undefined;
  const locale = await routeLocale(params);
  const product = fixture ? undefined : (await readPublicCatalog(undefined, slug))[0];
  if (!fixture && !product) notFound();
  const origin = indexingOrigin();
  const structuredData = product && origin && locale === "en" ? productGraph(origin, slug, product) : null;
  return <>
    {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />}
    <ProductDetailPage key={slug} slug={slug} initialProduct={product} fixture={candidates?.find((product) => product.slug === slug)} fixtures={candidates} />
  </>;
}
