jest.mock("@/src/lib/db", () => ({ prisma: { product: { findMany: jest.fn() } } }));
jest.mock("@/src/lib/product-gallery-db", () => ({ productImageOrder: [{ id: "asc" }] }));
import { prisma } from "@/src/lib/db";
import { GET } from "@/src/app/feeds/merchant/[filename]/route";
import { renderMerchantFeed, validGtin } from "@/src/lib/merchant/feed";
import { merchantFeedOrigin, merchantRelease } from "@/src/lib/merchant/release";
import { adsFunnelEvent, adsPurchaseEvent, adsPurchaseKey, adsRefundAdjustment } from "@/src/lib/analytics/ads-plan";
import { paidPurchase } from "@/src/lib/analytics/purchase";
import { publishOnce } from "@/src/lib/analytics/events";

const origin = "https://example.com";
const id = "7ab7c0a1-7728-41fd-9820-388904f48382";
const now = new Date("2026-12-11T05:00:00Z");
const row = {
  id, slug: "reviewed-oud", status: "active", name: "Oud & Amber", shortDescription: "A reviewed example.",
  category: "Perfumes", subcategory: "Oud", price: 125.5, compareAtPrice: 150, quantity: 4, hasVariants: false,
  images: [{ url: "/media/oud-2.webp" }, { url: "/media/oud-1.jpg" }], featuredImage: 1,
};
const approval = {
  approvedLocales: ["en"], condition: "new", brand: "Test & Co", imageUrls: ["/media/oud-1.jpg", "/media/oud-2.webp"],
  identifiers: { gtin: "4006381333931", mpn: "M-123" },
  googleCategory: "479", shippingLabel: "ae-carrier-approved", returnPolicyLabel: "ae-default",
};
const feed = (rows, options = {}) => renderMerchantFeed({ origin, now, locale: "en", rows, approved: { [id]: approval }, ...options });

test("RSS contains a stable public ID, clean URL and escaped approved purchase facts", () => {
  const result = feed([{ ...row, email: "private@example.com", sku: "internal-sku", barcode: "unverified" }]);
  expect(result).toMatchObject({ count: 1, skipped: 0 });
  expect(result.xml).toContain('xmlns:g="http://base.google.com/ns/1.0"');
  for (const pair of [
    ["id", id], ["title", "Oud &amp; Amber"], ["brand", "Test &amp; Co"], ["link", origin + "/products/reviewed-oud"],
    ["price", "125.50 AED"], ["condition", "new"], ["availability", "in_stock"],
    ["image_link", origin + "/media/oud-1.jpg"], ["additional_image_link", origin + "/media/oud-2.webp"],
    ["gtin", approval.identifiers.gtin], ["mpn", "M-123"], ["google_product_category", "479"],
    ["product_type", "Perfumes &gt; Oud"], ["shipping_label", "ae-carrier-approved"], ["return_policy_label", "ae-default"],
  ]) expect(result.xml).toContain(`<g:${pair[0]}>${pair[1]}</g:${pair[0]}>`);
  expect(result.xml).not.toMatch(/internal-sku|unverified|private@|sale_price/);
});

test("Sale pricing requires an approved in-window regular price shown on the landing page", () => {
  const promo = { ...approval, sale: { regularPrice: 150, startsAt: "2026-12-10T00:00:00Z", endsAt: "2026-12-12T00:00:00Z" } };
  const approved = { [id]: promo };
  expect(feed([row], { approved }).xml).toContain("<g:price>150.00 AED</g:price><g:sale_price>125.50 AED</g:sale_price>");
  expect(feed([{ ...row, compareAtPrice: 160 }], { approved }).xml).not.toContain("sale_price");
  expect(feed([row], { approved, now: new Date(promo.sale.endsAt) }).xml).not.toContain("sale_price");
});

test("Arabic generation supports localized canonical paths and truthful out-of-stock records", () => {
  expect(feed([row], { locale: "ar" }).count).toBe(0);
  const xml = feed([{ ...row, name: "عود وعنبر", shortDescription: "وصف معتمد للتجربة", quantity: 0 }],
    { locale: "ar", approved: { [id]: { ...approval, approvedLocales: ["ar"] } } }).xml;
  expect(xml).toContain("<language>ar-AE</language>");
  expect(xml).toContain(origin + "/ar/products/reviewed-oud");
  expect(xml).toContain("<g:title>عود وعنبر</g:title>");
  expect(xml).toContain("<g:availability>out_of_stock</g:availability>");
});

test("Eligibility excludes unreviewed, draft, preview and unsupported variant rows", () => {
  for (const product of [
    { ...row, id: "7ab7c0a1-7728-41fd-9820-388904f48383" }, { ...row, slug: "fictional-preview" },
    { ...row, status: "draft" }, { ...row, status: "archived" }, { ...row, hasVariants: true },
    { ...row, quantity: -1 }, { ...row, price: 125.555 }, { ...row, shortDescription: "<b>Not plain</b>" },
    { ...row, images: [{ url: "https://private.example.com/image.jpg?auth=secret" }], featuredImage: 0 },
    { ...row, images: [{ url: "/media/unapproved.jpg" }], featuredImage: 0 },
  ]) expect(feed([product]).count).toBe(0);
  expect(() => feed([row, row])).toThrow("Duplicate merchant offer ID");
});

test("Assigned identifiers are checked and absence must be explicitly approved", () => {
  expect(validGtin("4006381333931")).toBe(true);
  expect(validGtin("4006381333932")).toBe(false);
  expect(validGtin("0000000000000")).toBe(false);
  expect(feed([row], { approved: { [id]: { ...approval, identifiers: { gtin: "invalid" } } } }).count).toBe(0);
  const xml = feed([row], { approved: { [id]: { ...approval, identifiers: "unassigned" } } }).xml;
  expect(xml).toContain("<g:identifier_exists>no</g:identifier_exists>");
  expect(xml).not.toContain("<g:gtin>");
});

test("Disabled feed route reads no database data and exposes no product information", async () => {
  for (const filename of ["en.xml", "ar.xml", "unknown.xml"]) {
    const response = await GET(new Request(origin), { params: Promise.resolve({ filename }) });
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
  }
  expect(prisma.product.findMany).not.toHaveBeenCalled();
});

test("Feed needs production approval, verified tax and policy, and completed locale content", () => {
  const old = process.env;
  try {
    process.env = { ...old, NODE_ENV: "production", VERCEL_ENV: "production", SEO_INDEXING_ENABLED: "true",
      MERCHANT_FEED_ENABLED: "true", NEXT_PUBLIC_URL: origin };
    const release = { taxInclusivePricingVerified: true, uaeShippingAndReturnsVerified: true, offers: { [id]: approval } };
    expect(merchantFeedOrigin("en.xml", release)).toBe(origin);
    expect(merchantFeedOrigin("en.xml", merchantRelease)).toBeNull();
    expect(merchantFeedOrigin("en.xml", { ...release, taxInclusivePricingVerified: false })).toBeNull();
    expect(merchantFeedOrigin("en.xml", { ...release, uaeShippingAndReturnsVerified: false })).toBeNull();
    expect(merchantFeedOrigin("ar.xml", release)).toBeNull();
    process.env.VERCEL_ENV = "preview";
    expect(merchantFeedOrigin("en.xml", release)).toBeNull();
  } finally { process.env = old; }
});

test("Approved feed reads reviewed rows only and never serves a partial feed after a query error", async () => {
  const oldEnv = process.env;
  const oldRelease = { ...merchantRelease };
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  try {
    process.env = { ...oldEnv, NODE_ENV: "production", VERCEL_ENV: "production", SEO_INDEXING_ENABLED: "true",
      MERCHANT_FEED_ENABLED: "true", NEXT_PUBLIC_URL: origin };
    Object.assign(merchantRelease, { taxInclusivePricingVerified: true, uaeShippingAndReturnsVerified: true, offers: { [id]: approval } });
    prisma.product.findMany.mockResolvedValueOnce([{
      ...row, featuredGalleryImageId: "fixture-primary",
      images: [{ id: "fixture-primary", url: "/media/oud-1.jpg" }],
    }]);
    const request = new Request(origin + "/feeds/merchant/en.xml");
    const params = Promise.resolve({ filename: "en.xml" });
    const result = await GET(request, { params });
    expect(result.status).toBe(200);
    expect(result.headers.get("content-type")).toContain("application/rss+xml");
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(await result.text()).toContain("<g:id>" + id + "</g:id>");
    expect(prisma.product.findMany.mock.calls[0][0].where).toEqual({ id: { in: [id] }, status: "active" });
    prisma.product.findMany.mockRejectedValueOnce(new Error("private provider detail"));
    const failure = await GET(request, { params });
    expect(failure.status).toBe(503);
    expect(failure.headers.get("retry-after")).toBe("900");
    expect(await failure.text()).toBe("");
    expect(warn).toHaveBeenCalledWith("[merchant-feed] Feed generation failed");
  } finally {
    process.env = oldEnv;
    Object.assign(merchantRelease, oldRelease);
    warn.mockRestore();
  }
});

const policy = { enabled: true, marketingConsent: true, mode: "gtm" };
const order = {
  id: "private-order", paymentStatus: "PAID", paymentMethod: "STRIPE", status: "PROCESSING",
  totalAmount: 120, discount: 0, deliveryCost: 15, vatAmount: 5, giftCardFee: 0, codFee: 0,
  items: [{ productId: id, price: 100, quantity: 1 }], email: "private@example.com",
};

test("Funnel mapping is GTM-only, consent-gated and contains no private fields", () => {
  for (const event of ["view_item", "add_to_cart", "begin_checkout"]) {
    const input = { event, ecommerce: { items: [{ item_id: id, quantity: 1, price: 100, email: order.email }], currency: "AED", value: 100 } };
    expect(adsFunnelEvent(policy, input)).toEqual({ event: "dha_ads_" + event, ads: { item_ids: [id], currency: "AED" } });
    expect(adsFunnelEvent({ ...policy, enabled: false }, input)).toBeNull();
    expect(adsFunnelEvent({ ...policy, marketingConsent: false }, input)).toBeNull();
    expect(adsFunnelEvent({ ...policy, mode: "ga4" }, input)).toBeNull();
  }
});

test("Only paid orders and reconciled COD collections can map to confirmed revenue", () => {
  const purchase = adsPurchaseEvent(policy, order);
  expect(purchase).toEqual({ event: "dha_ads_purchase", ads: { transaction_id: paidPurchase(order).transaction_id, currency: "AED", value: 100 } });
  expect(JSON.stringify(purchase)).not.toContain(order.id);
  for (const paymentStatus of ["PENDING", "FAILED", "REFUNDED"]) {
    expect(adsPurchaseEvent(policy, { ...order, paymentStatus })).toBeNull();
  }
  const cod = { ...order, paymentMethod: "COD", status: "DELIVERED", codFee: 10, totalAmount: 130 };
  const record = { orderId: order.id, amountMinor: 13000, state: "VERIFIED" };
  expect(adsPurchaseEvent(policy, cod, record)).toMatchObject({ event: "dha_ads_cod_collected", ads: purchase.ads });
  expect(adsPurchaseEvent(policy, { ...cod, paymentStatus: "PENDING" }, record)).toBeNull();
  expect(adsPurchaseEvent(policy, cod, { ...record, state: "DISCREPANCY" })).toBeNull();
  expect(adsPurchaseEvent(policy, cod, { ...record, orderId: "other" })).toBeNull();
  expect(adsPurchaseEvent(policy, cod, { ...record, amountMinor: 500 })).toBeNull();
  expect(adsPurchaseEvent(policy, cod)).toBeNull();
});

test("One order maps to a single consent-approved purchase identity across replays", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const mockedDestination = jest.fn().mockReturnValue(true);
  for (let i = 0; i < 3; i++) {
    const conversion = adsPurchaseEvent(policy, order);
    publishOnce(storage, adsPurchaseKey(conversion), () => mockedDestination(conversion));
  }
  expect(adsPurchaseEvent({ ...policy, marketingConsent: false }, order)).toBeNull();
  expect(mockedDestination).toHaveBeenCalledTimes(1);
});

test("Refund adjustments restate the remaining original value and retract at zero", () => {
  const refund = { id: "private-refund", orderId: order.id, status: "SUCCEEDED", amountMinor: 3000,
    merchandiseMinor: 2500, shippingMinor: 300, taxMinor: 200, otherMinor: 0 };
  const input = { purchase: paidPurchase(order), refund, confirmedAt: now, previouslyRefundedMerchandiseMinor: 1000 };
  const restatement = adsRefundAdjustment(policy, input);
  expect(restatement).toMatchObject({ adjustment_type: "RESTATE", value: 65, currency: "AED", transaction_id: paidPurchase(order).transaction_id });
  expect(adsRefundAdjustment(policy, input)).toEqual(restatement);
  expect(adsRefundAdjustment(policy, { ...input, previouslyRefundedMerchandiseMinor: 7500 })).toMatchObject({ adjustment_type: "RETRACT" });
  expect(adsRefundAdjustment(policy, { ...input, previouslyRefundedMerchandiseMinor: 7600 })).toBeNull();
  expect(adsRefundAdjustment(policy, { ...input, refund: { ...refund, orderId: "other" } })).toBeNull();
  expect(adsRefundAdjustment(policy, { ...input, refund: { ...refund, status: "PENDING" } })).toBeNull();
});
