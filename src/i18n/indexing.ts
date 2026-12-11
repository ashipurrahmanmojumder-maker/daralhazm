import { canIndexPath } from "./locale";
import { isCollectionKey } from "./collections";

export function indexingOrigin() {
  if (process.env.SEO_INDEXING_ENABLED !== "true" || process.env.NODE_ENV !== "production" ||
      process.env.VERCEL_ENV !== "production") return null;
  const configured = process.env.NEXT_PUBLIC_URL || process.env.NEXT_PUBLIC_BASE_URL || process.env.APP_URL;
  if (!configured || !URL.canParse(configured)) return null;
  const url = new URL(configured);
  return url.protocol === "https:" && url.pathname === "/" && !url.username && !url.password &&
    !url.search && !url.hash && url.hostname.includes(".") &&
    !/\.(?:localhost|local|vercel\.app)$/.test(url.hostname) && url.hostname !== "vercel.app" &&
    !/^\d+(?:\.\d+){3}$/.test(url.hostname) ? url.origin : null;
}

export function hasCatalogFilters(query: URLSearchParams) {
  return ["search", "q", "category", "subcategory", "fragrance", "price", "availability", "sort", "page"]
    .some(key => query.has(key));
}

export function isIndexableRequest(path: string, locale: string, query: URLSearchParams) {
  if (!indexingOrigin()) return false;
  if (path === "/_next/image" || (/^\/images\/.+\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(path) && !path.includes("-preview"))) {
    return true;
  }
  return canIndexPath(path) &&
    (locale !== "ar" || path === "/" || path === "/products" ||
      (path.startsWith("/collections/") && isCollectionKey(path.slice(13)))) &&
    (path !== "/products" || !hasCatalogFilters(query));
}
