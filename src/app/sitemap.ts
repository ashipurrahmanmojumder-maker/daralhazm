import type { MetadataRoute } from "next";
import { prisma } from "../lib/db";
import { languagePath } from "../i18n/locale";
import { hasIndexableTranslation, languageAlternates } from "../i18n/seo";
import { readOptionalStorefrontContent } from "../lib/storefront-read";
import { indexingOrigin } from "../i18n/indexing";
import { seoCollections } from "../i18n/collections";
import { readPublicCatalog } from "../lib/public-catalog";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = indexingOrigin();
  if (!origin) return [];
  const absolute = (path: string) => new URL(path, origin).href;
  const routes = ["/", "/about", "/contact", "/privacy", "/terms", "/cookies", "/delivery", "/products", "/occasions"];
  const collections = await Promise.all(Object.keys(seoCollections).map(async key =>
    (await readPublicCatalog(key)).length ? "/collections/" + key : null));
  routes.push(...collections.filter((path): path is string => path !== null));
  const pages: MetadataRoute.Sitemap = routes.flatMap(path => {
    if (!hasIndexableTranslation(path)) return [{ url: absolute(path) }];
    const languages = Object.fromEntries(Object.entries(languageAlternates(path)).map(([locale, value]) => [locale, absolute(value)]));
    return [path, languagePath("ar", path)].map(url => ({ url: absolute(url), alternates: { languages } }));
  });
  const products = await readOptionalStorefrontContent("metadata", () =>
    prisma.product.findMany({ where: { status: "active" }, select: { slug: true, updatedAt: true } }),
  );
  return [
    ...pages,
    ...(products ?? []).filter(product => !product.slug.toLowerCase().endsWith("-preview")).map(product => ({
      url: absolute("/products/" + encodeURIComponent(product.slug)),
      lastModified: product.updatedAt,
    })),
  ];
}
