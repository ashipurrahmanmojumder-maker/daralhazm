import { toAedMinorUnits } from "@/src/lib/checkout-money";
import { safeItemId } from "@/src/lib/analytics/events";
import { languagePath, type Locale } from "@/src/i18n/locale";

export type MerchantApproval = {
  approvedLocales: readonly Locale[];
  condition: "new" | "used" | "refurbished";
  brand: string;
  identifiers: { gtin: string; mpn?: string } | { mpn: string } | "unassigned";
  googleCategory?: string;
  imageUrls: readonly string[];
  sale?: { regularPrice: number; startsAt: string; endsAt: string };
  shippingLabel?: string;
  returnPolicyLabel?: string;
};

export type MerchantListing = {
  id: string; slug: string; status: string; name: string; shortDescription: string;
  category: string; subcategory: string;
  price: number; compareAtPrice: number; quantity: number; hasVariants: boolean;
  images: { url: string }[]; featuredImage: number;
};

export const merchantSourceLimit = 2_000;
const imageExtensions = /\.(?:png|jpe?g|gif|webp|bmp|tiff?)$/i;

export function validGtin(value: string) {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value) || /^0+$/.test(value)) return false;
  const digits = [...value].map(Number);
  const sum = digits.slice(0, -1).reverse().reduce((total, digit, i) => total + digit * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === digits.at(-1);
}

function cleanText(value: string, limit: number) {
  const text = value.trim().replace(/\s+/g, " ");
  if (!text || Array.from(text).length > limit || /[<>]/.test(text)) return null;
  return [...text].every(character => {
    const point = character.codePointAt(0)!;
    return point >= 32 && (point < 0xd800 || point > 0xdfff) && point !== 0xfffe && point !== 0xffff;
  }) ? text : null;
}

function imageUrl(input: string, origin: string) {
  if (input.startsWith("//") || input.includes("\\") ||
      (!input.startsWith("/") && !URL.canParse(input)) || !URL.canParse(input, origin)) return null;
  const url = new URL(input, origin);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      url.href.length > 2000 || /(?:preview|placeholder|\/development\/)/i.test(url.pathname)) return null;
  const supportedHost = url.origin === origin || (url.hostname === "res.cloudinary.com" &&
    /^\/[^/]+\/image\/upload\//.test(url.pathname));
  return supportedHost && imageExtensions.test(url.pathname) ? url.href : null;
}

const escapeXml = (value: string) => value.replace(/[<>&"']/g, char => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
})[char]!);
const g = (name: string, value: string) => `<g:${name}>${escapeXml(value)}</g:${name}>`;
const aed = (cents: number) => `${(cents / 100).toFixed(2)} AED`;

function listingXml(row: MerchantListing, approval: MerchantApproval, locale: Locale, origin: string, now: number) {
  const title = cleanText(row.name, 150);
  const description = cleanText(row.shortDescription, 5000);
  const brand = cleanText(approval.brand, 70);
  const price = toAedMinorUnits(row.price);
  if (!approval.approvedLocales.includes(locale) || row.status !== "active" || !safeItemId(row.id) || row.hasVariants ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) || row.slug.endsWith("-preview") ||
      !title || !description || !brand || !price || !Number.isSafeInteger(row.quantity) || row.quantity < 0) return null;

  const primary = imageUrl(row.images[row.featuredImage]?.url ?? row.images[0]?.url ?? "", origin);
  const allowed = new Set(approval.imageUrls.map(url => imageUrl(url, origin)));
  if (!primary || !allowed.has(primary)) return null;
  const additional = new Set(row.images.map(image => imageUrl(image.url, origin))
    .filter((url): url is string => Boolean(url && url !== primary && allowed.has(url))));

  const identifiers = approval.identifiers;
  const gtin = identifiers !== "unassigned" && "gtin" in identifiers ? identifiers.gtin : undefined;
  const mpn = identifiers !== "unassigned" && identifiers.mpn ? cleanText(identifiers.mpn, 70) : null;
  if ((gtin !== undefined && !validGtin(gtin)) || (identifiers !== "unassigned" && identifiers.mpn && !mpn)) return null;

  const sale = approval.sale;
  const regular = sale ? toAedMinorUnits(sale.regularPrice) : null;
  const activeSale = sale && regular && regular > price && toAedMinorUnits(row.compareAtPrice) === regular &&
    Date.parse(sale.startsAt) <= now && now < Date.parse(sale.endsAt);
  const productType = [cleanText(row.category, 750), cleanText(row.subcategory, 750)].filter(Boolean).join(" > ");
  const shippingLabel = approval.shippingLabel && cleanText(approval.shippingLabel, 100);
  const returnLabel = approval.returnPolicyLabel && cleanText(approval.returnPolicyLabel, 100);

  return "<item>" + [
    g("id", row.id), g("title", title), g("description", description),
    g("link", new URL(languagePath(locale, "/products/" + row.slug), origin).href),
    g("image_link", primary), ...[...additional].slice(0, 10).map(url => g("additional_image_link", url)),
    g("availability", row.quantity > 0 ? "in_stock" : "out_of_stock"),
    g("price", aed(activeSale ? regular : price)),
    activeSale ? g("sale_price", aed(price)) : "",
    g("condition", approval.condition), g("brand", brand),
    identifiers === "unassigned" ? g("identifier_exists", "no") : "",
    gtin ? g("gtin", gtin) : "", mpn ? g("mpn", mpn) : "",
    approval.googleCategory && /^\d+$/.test(approval.googleCategory) ? g("google_product_category", approval.googleCategory) : "",
    productType && productType.length <= 750 ? g("product_type", productType) : "",
    shippingLabel ? g("shipping_label", shippingLabel) : "",
    returnLabel ? g("return_policy_label", returnLabel) : "",
  ].join("") + "</item>";
}

export function renderMerchantFeed(input: {
  origin: string; locale: Locale; now: Date;
  rows: readonly MerchantListing[]; approved: Readonly<Record<string, MerchantApproval>>;
}) {
  const { origin, locale, now, rows, approved } = input;
  if (!URL.canParse(origin) || new URL(origin).origin !== origin || !origin.startsWith("https://") ||
      rows.length > merchantSourceLimit || !Number.isFinite(now.valueOf())) throw new Error("Invalid merchant source configuration");
  const seen = new Set<string>();
  const items = rows.flatMap(row => {
    if (seen.has(row.id)) throw new Error("Duplicate merchant offer ID");
    seen.add(row.id);
    const approval = Object.hasOwn(approved, row.id) ? approved[row.id] : undefined;
    const item = approval && listingXml(row, approval, locale, origin, now.valueOf());
    return item ? [item] : [];
  });
  const language = locale === "ar" ? "ar-AE" : "en-AE";
  return {
    count: items.length,
    skipped: rows.length - items.length,
    xml: '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>' +
      "<title>DAR AL-HAZM PERFUME</title><link>" + escapeXml(new URL(languagePath(locale, "/"), origin).href) + "</link>" +
      "<description>DAR AL-HAZM PERFUME</description><language>" + language + "</language>" +
      items.join("\n") + "</channel></rss>",
  };
}
