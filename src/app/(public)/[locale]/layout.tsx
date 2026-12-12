import React, { Suspense } from "react";
import Footer from "@/src/components/layout/Footer";
import Header from "@/src/components/layout/Header";
import StorefrontStateHydration from "@/src/components/layout/StorefrontStateHydration";
import AnalyticsPreferences from "@/src/components/layout/AnalyticsPreferences";
import { webmasterVerification } from "@/src/lib/webmaster-verification";

import type { Metadata } from "next";
import { routeLocale, type LocaleParams, requestStorefrontPath } from "@/src/i18n/server";
import { translator } from "@/src/i18n/messages";
import DocumentLayout, { documentMetadata, documentViewport } from "@/src/components/layout/DocumentLayout";
import { storefrontMetadata } from "@/src/i18n/seo";
import { notFound } from "next/navigation";
import { isCollectionKey } from "@/src/i18n/collections";
import { readPublicCatalog } from "@/src/lib/public-catalog";
import { previewProducts } from "@/src/data/perfumePreview";
import { PERFUME_PREVIEW_ENABLED } from "@/src/config/perfumePreview";

export const dynamic = "force-dynamic";
export const viewport = documentViewport;

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await routeLocale(params);
  const path = await requestStorefrontPath();
  return { ...documentMetadata, ...storefrontMetadata(locale, path),
    ...(locale === "en" && path === "/" && { verification: webmasterVerification() }) };
}

export default async function PublicLayout({
  children, params,
}: LocaleParams & {
  children: React.ReactNode;
}) {
  const locale = await routeLocale(params);
  // Validate dynamic landing pages before the nested loading boundaries can stream a 200.
  const [, section, segment] = (await requestStorefrontPath()).split("/");
  if (segment && section === "collections" && !isCollectionKey(segment)) notFound();
  if (segment && section === "products") {
    let slug: string;
    try { slug = decodeURIComponent(segment); } catch { notFound(); }
    const fixture = previewProducts.some(product => product.slug === slug);
    if (fixture ? !PERFUME_PREVIEW_ENABLED : !(await readPublicCatalog(undefined, slug)).length) notFound();
  }
  const t = translator(locale);
  return (
    <DocumentLayout locale={locale}>
      <div className="min-h-screen overflow-x-hidden flex flex-col">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:z-[70] focus:rounded-sm focus:bg-perfume-green focus:p-3 focus:text-perfume-ivory">{t("Skip to content")}</a>
        <StorefrontStateHydration />
        <Header />

        <main id="main-content" tabIndex={-1} className="flex-1">{children}</main>

        {/* Footer */}
        <Suspense fallback={null}><Footer /></Suspense>
        <AnalyticsPreferences />
      </div>
    </DocumentLayout>
  );
}
