import type { Metadata } from "next";
import { canIndexPath, languagePath, type Locale } from "./locale";
import { translator } from "./messages";
import { indexingOrigin } from "./indexing";
import { organizationName } from "./structured-data";
import { isCollectionKey, seoCollections } from "./collections";

const descriptions: Record<string, [string, string]> = {
  "/": ["Discover Arabian perfumery at DAR AL-HAZM. Explore perfumes, oud, attar, bakhoor and fragrance gifts in the UAE.", "اكتشف فن العطور العربية مع دار الحزم. تصفّح العطور والعود والزيوت العطرية والبخور وهدايا العطور في الإمارات."],
  "/products": ["Explore the DAR AL-HAZM fragrance collection. Browse by collection or fragrance family.", "تصفّح مجموعة عطور دار الحزم حسب المجموعة أو العائلة العطرية."],
  "/about": ["Explore the story and fragrance philosophy of DAR AL-HAZM PERFUME.", "تعرّف على قصة دار الحزم للعطور ورؤيتها في عالم العطور."],
  "/occasions": ["Explore fragrance gifts and discover the DAR AL-HAZM gift collections.", "تصفّح هدايا العطور واكتشف مجموعات الهدايا من دار الحزم."],
  "/contact": ["Find contact information for DAR AL-HAZM PERFUME.", "تعرّف على طرق التواصل مع دار الحزم للعطور."],
  "/delivery": ["Read the delivery information for DAR AL-HAZM PERFUME orders.", "اطّلع على معلومات توصيل طلبات دار الحزم للعطور."],
};

const pageTitles: Record<string, string> = {
  "/products": "The Fragrance Collection",
  "/about": "Our Story",
  "/contact": "Contact us",
  "/delivery": "Delivery information",
  "/privacy": "Privacy",
  "/terms": "Terms",
  "/cookies": "Cookies",
  "/occasions": "Gift Sets",
  "/cart": "Shopping bag",
  "/checkout": "Checkout",
  "/checkout/success": "Order Confirmation",
  "/wishlist": "Wishlist",
  "/track-order": "Track Your Order",
  "/account": "Your account",
  "/account/orders": "Order history",
  "/account/settings": "Profile",
  "/auth/login": "Sign in",
  "/auth/register": "Create Account",
  "/auth/forgot-password": "Forgot Password",
  "/auth/reset-password": "Reset Password",
  "/auth/verify": "Verify Email",
  "/auth/verify-pending": "Check Your Email",
};

export function languageAlternates(path: string) {
  return { "en-AE": path, "ar-AE": languagePath("ar", path), "x-default": path };
}

// Catalog and legal copy remain unindexed in Arabic until approved translations are available.
export function hasIndexableTranslation(path: string) {
  return path === "/" || path === "/products" || (path.startsWith("/collections/") && isCollectionKey(path.slice(13)));
}

export function storefrontMetadata(locale: Locale, path: string): Metadata {
  const t = translator(locale);
  const brand = organizationName;
  const page = pageTitles[path];
  const key = path.startsWith("/collections/") ? path.slice(13) : "";
  const collection = isCollectionKey(key) ? seoCollections[key][locale] : undefined;
  const label = collection?.[0] || (page && t(page)) || (path === "/" && (locale === "ar" ? "فن العطور العربية" : "The Art of Arabian Scent"));
  const title = label ? `${label} | ${brand}` : brand;
  const description = collection?.[1] || descriptions[path]?.[locale === "ar" ? 1 : 0] || (page
    ? `${t(page)} | ${brand}`
    : t("Luxury Arabian perfumes, oud, attar and gift sets."));
  const url = languagePath(locale, path);
  const index = Boolean(indexingOrigin()) &&
    canIndexPath(path) && (locale === "en" || hasIndexableTranslation(path));
  return {
    title: { default: title, template: `%s | ${brand}` },
    description,
    robots: { index, follow: index },
    alternates: { canonical: url, ...(hasIndexableTranslation(path) && { languages: languageAlternates(path) }) },
    openGraph: { title, description, url, siteName: brand, locale: locale === "ar" ? "ar_AE" : "en_AE", type: "website" },
  };
}

export function collectionMetadata(locale: Locale, key: keyof typeof seoCollections, hasProducts: boolean): Metadata {
  const base = storefrontMetadata(locale, "/collections/" + key);
  if (base.title && typeof base.title === "object" && "default" in base.title) {
    base.title = { absolute: base.title.default };
  }
  if (hasProducts) return base;

  return {
    ...base,
    robots: { index: false, follow: false },
    alternates: process.env.VERCEL_ENV === "preview"
      ? base.alternates
      : { canonical: base.alternates?.canonical },
  };
}
