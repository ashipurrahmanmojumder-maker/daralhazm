import { NextRequest } from "next/server";
import { middleware } from "@/src/middleware";
import { indexingOrigin, isIndexableRequest } from "@/src/i18n/indexing";
import { collectionMetadata, storefrontMetadata } from "@/src/i18n/seo";
import { productGraph, serializeJsonLd, storefrontGraph } from "@/src/i18n/structured-data";
import robots from "@/src/app/robots";

const originalEnv = process.env;
const origin = "https://example.com";
beforeEach(() => { process.env = { ...originalEnv, NODE_ENV: "production", VERCEL_ENV: "production", NEXT_PUBLIC_URL: origin, SEO_INDEXING_ENABLED: "false" }; });
afterEach(() => { process.env = originalEnv; });

test("Indexing defaults to disabled even in a production build", () => {
  expect(indexingOrigin()).toBeNull();
  expect(robots().sitemap).toBeUndefined();
  expect(middleware(new NextRequest(origin + "/ar?utm_source=review")).headers.get("x-robots-tag")).toBe("noindex, nofollow");
});

test("Preview remains excluded with the release setting present", () => {
  process.env.SEO_INDEXING_ENABLED = "true";
  process.env.VERCEL_ENV = "preview";
  expect(indexingOrigin()).toBeNull();
});

test("Release eligibility distinguishes tracking, filters, unapproved translations and private pages", () => {
  process.env.SEO_INDEXING_ENABLED = "true";
  expect(indexingOrigin()).toBe(origin);
  expect(robots().sitemap).toBe(origin + "/sitemap.xml");
  for (const [path, locale, query, eligible] of [
    ["/products", "ar", "utm_source=review", true],
    ["/products", "en", "search=oud", false],
    ["/products", "en", "page=2", false],
    ["/products/example", "ar", "", false],
    ["/collections/oud-attar", "ar", "", true],
    ["/track-order", "en", "", false],
    ["/dashboard/orders", "en", "", false],
    ["/images/perfume.webp", "en", "", true],
    ["/images/al-noor-preview-detail.webp", "en", "", false],
  ]) {
    expect(isIndexableRequest(path, locale, new URLSearchParams(query))).toBe(eligible);
  }
});

test("Catalog locale pairs are reciprocal and use distinct descriptions", () => {
  const route = "/collections/oud-attar";
  const en = storefrontMetadata("en", route);
  const ar = storefrontMetadata("ar", route);
  expect(en.alternates.canonical).toBe(route);
  expect(ar.alternates.canonical).toBe("/ar" + route);
  expect(en.alternates.languages).toEqual(ar.alternates.languages);
  expect(ar.alternates.languages["x-default"]).toBe(route);
  expect(ar.description).not.toBe(en.description);
  expect(storefrontMetadata("ar", "/about").alternates.languages).toBeUndefined();
});

test("Product markup uses an AED offer, verified stock, and safe serialization", () => {
  const name = "</script> Oud";
  const graph = productGraph(origin, "oud", { status: "active", name, shortDescription: "", price: 125.5, quantity: 0, images: [{ url: "/oud.webp" }] });
  const markup = serializeJsonLd(graph);
  expect(markup).not.toContain("<");
  expect(JSON.parse(markup)["@graph"][1]).toMatchObject({ name, offers: {
    price: 125.5, priceCurrency: "AED", availability: "https://schema.org/OutOfStock",
  } });
  expect(productGraph(origin, "oud", { status: "active", name, shortDescription: "", price: 125, quantity: 2, images: [{ url: "data:image/png;base64,AA" }] })["@graph"]).toHaveLength(1);
  const [organization, website] = storefrontGraph(origin)["@graph"];
  expect(organization).toMatchObject({ "@type": "Organization", name: "DAR AL-HAZM PERFUME", url: origin + "/" });
  expect(website).toMatchObject({ "@type": "WebSite", publisher: { "@id": organization["@id"] }, inLanguage: ["en-AE", "ar-AE"] });
});

test("Training directives stay separate from search discovery in every environment", () => {
  const training = { userAgent: ["GPTBot", "Google-Extended", "ClaudeBot", "Applebot-Extended"], disallow: "/" };
  expect(robots().rules).toContainEqual(training);
  expect(robots().rules).toHaveLength(2);
  process.env.SEO_INDEXING_ENABLED = "true";
  expect(robots().rules).toContainEqual(training);
  expect(robots().rules).toContainEqual({
    userAgent: ["Googlebot", "Bingbot", "OAI-SearchBot", "Claude-SearchBot", "Applebot"], allow: "/", disallow: "/api/",
  });
  process.env.VERCEL_ENV = "preview";
  expect(robots().rules).toHaveLength(2);
  expect(robots().sitemap).toBeUndefined();
});

test("Draft and preview products cannot emit commercial markup, and eligible offers use visible facts", () => {
  const product = { status: "active", name: "Example", shortDescription: "<p>Visible text</p>", price: 125, quantity: 2, images: [{ url: "/oud.webp" }, { url: "//unverified.example/oud.webp" }] };
  expect(productGraph(origin, "oud", { ...product, status: "draft" })).toBeNull();
  expect(productGraph(origin, "oud-PREVIEW", product)).toBeNull();
  const [breadcrumb, data] = productGraph(origin, "oud", product)["@graph"];
  expect(breadcrumb.itemListElement.at(-1)).toMatchObject({ item: origin + "/products/oud", name: product.name });
  expect(data).toMatchObject({ name: product.name, image: [origin + "/oud.webp"], offers: { price: 125, availability: "https://schema.org/InStock" } });
  expect(data).not.toHaveProperty("description");
});

test("Empty bilingual collections have reciprocal Preview alternates without becoming indexable", () => {
  const path = "/collections/oud-attar";
  process.env.SEO_INDEXING_ENABLED = "true";
  process.env.VERCEL_ENV = "preview";
  const en = collectionMetadata("en", "oud-attar", false);
  const ar = collectionMetadata("ar", "oud-attar", false);
  expect(en.robots).toEqual({ index: false, follow: false });
  expect(ar.robots).toEqual(en.robots);
  expect(en.alternates.canonical).toBe(path);
  expect(ar.alternates.canonical).toBe("/ar" + path);
  expect(ar.alternates.languages).toEqual(en.alternates.languages);
  expect(ar.alternates.languages).toEqual({ "en-AE": path, "ar-AE": "/ar" + path, "x-default": path });

  process.env.VERCEL_ENV = "production";
  expect(collectionMetadata("ar", "oud-attar", false).alternates).toEqual({ canonical: "/ar" + path });
  expect(collectionMetadata("ar", "oud-attar", true).robots.index).toBe(true);
});
