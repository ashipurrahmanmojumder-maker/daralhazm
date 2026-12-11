export type Locale = "en" | "ar";

export const localeHeader = "x-storefront-locale";
export const pathHeader = "x-storefront-path";
export const localeCookie = "storefront-language";
const publicRoute = /^\/(?:products(?:\/[^/]+)?|collections\/[^/]+|about|contact|delivery|privacy|terms|cookies|occasions|cart|checkout(?:\/success)?|wishlist|track-order|account(?:\/(?:orders|settings))?|auth\/(?:login|register|forgot-password|reset-password|verify|verify-pending))?\/?$/;
const indexableRoute = /^\/(?:products(?:\/[^/]+)?|collections\/[^/]+|about|contact|delivery|privacy|terms|cookies|occasions)?\/?$/;

export function isStorefrontPath(path: string) {
  return publicRoute.test(path);
}

export function canIndexPath(path: string) {
  return indexableRoute.test(path);
}

export function languagePath(locale: Locale, href: string) {
  const path = href.split(/[?#]/, 1)[0];
  if (!isStorefrontPath(path) || href.startsWith("//") || href.includes("\\")) return href;
  return locale === "ar" ? "/ar" + (path === "/" ? href.slice(1) : href) : href;
}

export function storefrontPath(path: string) {
  return path.replace(/^\/(?:ar|en)(?=\/|$)/, "") || "/";
}

export function intlLocale(locale: Locale) {
  return locale === "ar" ? "ar-AE" : "en-AE";
}

export function marketPrice(amount: number, locale: Locale) {
  return new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency: "AED", currencyDisplay: "code" }).format(amount);
}

export function catalogMeasurement(size: string, locale: Locale) {
  if (locale === "en") return size;
  const measurement = /^(?:(\d+)\s*[×x]\s*)?(\d+(?:\.\d+)?)\s*(ml|g)$/i.exec(size.trim());
  if (!measurement) return size;
  const [, count, quantity, unit] = measurement;
  const format = new Intl.NumberFormat(intlLocale(locale));
  const amount = format.format(Number(quantity));
  const label = unit.toLowerCase() === "ml" ? "مل" : "غ";
  return `${count ? `${format.format(Number(count))} × ` : ""}${amount}\u00a0${label}`;
}