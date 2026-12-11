import AnalyticsView from "@/src/components/layout/AnalyticsView";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/src/i18n/client";
import { routeLocale } from "@/src/i18n/server";
import { translator } from "@/src/i18n/messages";
import { storefrontMetadata } from "@/src/i18n/seo";
import { isCollectionKey, seoCollections } from "@/src/i18n/collections";
import { readPublicCatalog } from "@/src/lib/public-catalog";
import ProductCard from "@/src/components/product/ProductCard";
import { PERFUME_PREVIEW_ENABLED } from "@/src/config/perfumePreview";
import { previewProducts } from "@/src/data/perfumePreview";
import { resolvePreviewProductImages } from "@/src/lib/storefrontImages";
import { categoryAliases } from "@/src/lib/product-experience";

type Props = { params: Promise<{ locale: string; collection: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { collection } = await params;
  if (!isCollectionKey(collection)) notFound();
  const locale = await routeLocale(params);
  const base = storefrontMetadata(locale, "/collections/" + collection);
  const title = typeof base.title === "object" && base.title && "default" in base.title ? base.title.default : undefined;
  if (title) base.title = { absolute: title };
  if (PERFUME_PREVIEW_ENABLED || !(await readPublicCatalog(collection)).length) {
    return { ...base, robots: { index: false, follow: false }, alternates: { canonical: base.alternates?.canonical } };
  }
  return base;
}

export default async function CollectionPage({ params }: Props) {
  const { collection } = await params;
  if (!isCollectionKey(collection)) notFound();
  const locale = await routeLocale(params);
  const t = translator(locale);
  const [title, description] = seoCollections[collection][locale];
  const products = PERFUME_PREVIEW_ENABLED
    ? resolvePreviewProductImages(previewProducts).filter(product => categoryAliases[collection].includes(product.category.toLowerCase().trim()))
    : await readPublicCatalog(collection);
  return <div className="min-h-screen bg-perfume-ivory text-perfume-charcoal">
    <section className="bg-perfume-green px-5 py-12 text-perfume-ivory sm:px-10">
      <div className="mx-auto max-w-[82rem]">
        <Link href="/products" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("Browse fragrances")}</Link>
        <h1 className="font-cormorant text-5xl font-semibold sm:text-7xl">{title}</h1>
        <p className="mt-4 max-w-xl">{description}</p>
      </div>
    </section>
    <section aria-label={title} className="mx-auto max-w-[82rem] px-5 py-10 sm:px-10">
      {PERFUME_PREVIEW_ENABLED && <p className="mb-5 text-sm">{t("Development preview · Fictional products · Not for sale")}</p>}
      {!PERFUME_PREVIEW_ENABLED && <AnalyticsView event="view_item_list" lines={products.map(product => ({ product, quantity: 1 }))} />}
      {products.length ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {products.map(product => <ProductCard key={product.id} product={product} previewMode={PERFUME_PREVIEW_ENABLED} />)}
      </div> : <p>{locale === "ar" ? "لا تتوفر عطور في هذه المجموعة حالياً." : "No fragrances are available in this collection yet."}</p>}
      <Link href={`/products?category=${collection}`} className="mt-6 inline-flex min-h-11 items-center underline underline-offset-4">{t("Browse fragrances")}</Link>
    </section>
  </div>;
}
