import { analyticsDestination, analyticsSink, campaignParams, commerceItems, createAnalyticsBridge, publishOnce } from "@/src/lib/analytics/events";
import { confirmedRefund, paidPurchase } from "@/src/lib/analytics/purchase";
import { webmasterVerification } from "@/src/lib/webmaster-verification";

const id = "7ab7c0a1-7728-41fd-9820-388904f48382";
const order = {
  id: "private-order-reference", status: "PROCESSING", paymentStatus: "PAID", paymentMethod: "STRIPE",
  discount: 0.01, deliveryCost: 15, vatAmount: 7.5, codFee: 0, giftCardFee: 2, totalAmount: 174.49,
  items: [{ productId: id, price: 50, quantity: 3 }], email: "private@example.com",
};

test("selects only one configured destination and defaults off", () => {
  expect(analyticsDestination("gtm", "G-TEST", "GTM-TEST")).toEqual({ mode: "gtm", id: "GTM-TEST" });
  expect(analyticsDestination("ga4", "G-TEST", "GTM-TEST")).toEqual({ mode: "ga4", id: "G-TEST" });
  expect(analyticsDestination("gtm", "G-TEST")).toBeNull();
  expect(analyticsDestination(undefined, "G-TEST", "GTM-TEST")).toBeNull();
});

test("GA4 direct and GTM route one event through exactly one injected provider", () => {
  const gtag = jest.fn();
  const push = jest.fn();
  const transport = { gtag, push, origin: "https://example.com" };
  const gt = createAnalyticsBridge(analyticsSink({ mode: "gtm", id: "GTM-TEST" }, transport), true);
  gt.consent({ analytics: true, marketing: false });
  gt.emit({ event: "page_view", page_path: "/ignored" }, "/ar/products", "ar");
  expect(gtag).not.toHaveBeenCalled();
  expect(push).toHaveBeenLastCalledWith({ event: "page_view", page_path: "/ar/products", locale: "ar-AE" });
  push.mockClear();
  const ga = createAnalyticsBridge(analyticsSink({ mode: "ga4", id: "G-TEST" }, transport), true);
  ga.consent({ analytics: true, marketing: false });
  ga.emit({ event: "page_view", page_path: "/ignored" }, "/ar/products", "ar", { utm_source: "google" });
  expect(push).not.toHaveBeenCalled();
  expect(gtag).toHaveBeenLastCalledWith("event", "page_view", { page_location: "https://example.com/ar/products", page_referrer: "", locale: "ar-AE", campaign_source: "google", send_to: "G-TEST" });
});

test("analytics opt-in, withdrawal and total disablement work on both locales", () => {
  const send = jest.fn();
  const disabled = createAnalyticsBridge(send, false);
  const view = { event: "page_view", page_path: "/products?email=secret" };
  disabled.consent({ analytics: true, marketing: true });
  expect(disabled.emit(view, "/products", "en")).toBe(false);
  expect(send).not.toHaveBeenCalled();

  const active = createAnalyticsBridge(send, true);
  expect(active.emit(view, "/products", "en")).toBe(false);
  active.consent({ analytics: false, marketing: true });
  expect(active.emit(view, "/products", "en")).toBe(false);
  active.consent({ analytics: true, marketing: true });
  expect(active.emit(view, "/ar/products", "ar", { utm_source: "chatgpt.com", email: "private" })).toBe(true);
  expect(send).toHaveBeenLastCalledWith({ event: "page_view", page_path: "/ar/products", locale: "ar-AE", utm_source: "chatgpt.com" });
  for (const path of ["/dashboard/orders", "/ar/account/orders", "/track-order", "/ar/auth/login", "/products/demo-preview", "/checkout/success"]) {
    expect(active.emit(view, path, "en")).toBe(false);
  }
  active.consent({ analytics: false, marketing: false });
  expect(send).toHaveBeenLastCalledWith({ event: "dha_consent", consent: {
    analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
  } });
  expect(active.emit(view, "/products", "en")).toBe(false);
});

test("shopping events retain AED, approved item IDs and quantities without copying item data", () => {
  const send = jest.fn();
  const bridge = createAnalyticsBridge(send, true);
  bridge.consent({ analytics: true, marketing: false });
  const ecommerce = commerceItems([{ product: { id, price: 12.5, email: "private@example.com" }, quantity: 2 }]);
  expect(commerceItems([{ product: { id: "preview-1", price: 1 }, quantity: 1 }])).toBeNull();
  const names = ["view_item_list", "select_item", "view_item", "add_to_wishlist", "add_to_cart", "remove_from_cart", "view_cart", "begin_checkout", "add_shipping_info", "add_payment_info"];
  for (const [i, event] of names.entries()) {
    expect(bridge.emit({ event, ecommerce: { ...ecommerce, address: "private" }, email: "private" }, "/products", i % 2 ? "ar" : "en")).toBe(true);
    expect(send.mock.calls.at(-2)[0]).toEqual({ ecommerce: null });
    expect(send.mock.calls.at(-1)[0]).toMatchObject({ event, ecommerce: { value: 25, currency: "AED", items: [{ item_id: id, quantity: 2, price: 12.5 }] } });
  }
  bridge.emit({ event: "search", search_term: "private@example.com" }, "/products", "en");
  expect(send.mock.calls.at(-1)[0]).toMatchObject({ event: "search", search_term: "(redacted)" });
  expect(JSON.stringify(send.mock.calls)).not.toContain("private");
  expect(campaignParams("?utm_source=google&utm_campaign=dha-uae-launch&utm_id=dha-unapproved&utm_content=private%40example.com&utm_term=secret&orderId=token", ["dha-uae-launch"]))
    .toEqual({ utm_source: "google", utm_campaign: "dha-uae-launch" });
});

test("paid purchases reconcile historical amounts and preserve a stable non-order transaction ID", () => {
  const purchase = paidPurchase(order);
  expect(purchase).toMatchObject({ currency: "AED", value: 149.99, tax: 7.5, shipping: 15 });
  expect(purchase.items).toEqual([{ item_id: id, price: 50, quantity: 2 }, { item_id: id, price: 49.99, quantity: 1, discount: 0.01 }]);
  expect(purchase.transaction_id).toMatch(/^[a-f0-9]{32}$/);
  expect(paidPurchase(order)).toEqual(purchase);
  expect(JSON.stringify(purchase)).not.toMatch(/private|@|order-reference/);
  const send = jest.fn();
  const bridge = createAnalyticsBridge(send, true);
  bridge.consent({ analytics: true, marketing: false });
  expect(bridge.emit({ event: "purchase", ecommerce: purchase }, "/ar/checkout/success", "ar")).toBe(true);
  expect(send.mock.calls.at(-1)[0]).toMatchObject({ event: "purchase", locale: "ar-AE", ecommerce: purchase });
});

test("COD placement and failed, abandoned, cancelled or financially inconsistent orders omit purchase", () => {
  for (const paymentStatus of ["PENDING", "FAILED", "REFUNDED"]) {
    expect(paidPurchase({ ...order, paymentStatus })).toBeNull();
    expect(paidPurchase({ ...order, paymentStatus, paymentMethod: "COD" })).toBeNull();
  }
  expect(paidPurchase({ ...order, status: "CANCELLED" })).toBeNull();
  expect(paidPurchase({ ...order, totalAmount: 1 })).toBeNull();
  expect(paidPurchase({ ...order, paymentMethod: "COD", codFee: 10, totalAmount: 184.49 }).value).toBe(149.99);
});

test("purchase replay shares a browser marker and transient failures release it", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const send = jest.fn().mockReturnValueOnce(false).mockReturnValue(true);
  expect(publishOnce(storage, "purchase", send)).toBe(false);
  expect(publishOnce(storage, "purchase", send)).toBe(true);
  expect(publishOnce(storage, "purchase", send)).toBe(false);
  expect(send).toHaveBeenCalledTimes(2);
});

test("refunds require confirmed status and explicit, balanced accounting", () => {
  const refund = { id: "private-refund", orderId: order.id, status: "SUCCEEDED", amountMinor: 4000, merchandiseMinor: 3400, shippingMinor: 300, taxMinor: 300, otherMinor: 0 };
  expect(confirmedRefund(refund)).toMatchObject({ event: "refund", ecommerce: { transaction_id: paidPurchase(order).transaction_id, value: 34, tax: 3, shipping: 3 } });
  expect(confirmedRefund({ ...refund, id: "another-refund" }).refund_id).not.toBe(confirmedRefund(refund).refund_id);
  expect(confirmedRefund({ ...refund, status: "PENDING" })).toBeNull();
  expect(confirmedRefund({ ...refund, taxMinor: 200 })).toBeNull();
});

test("webmaster tags validate configured tokens and exclude preview", () => {
  const current = process.env;
  try {
    process.env = { ...current, NODE_ENV: "production", VERCEL_ENV: "production", WEBMASTER_VERIFICATION_ENABLED: "true",
      GOOGLE_SITE_VERIFICATION: "example-verification", BING_SITE_VERIFICATION: "0123456789abcdef0123456789abcdef" };
    expect(webmasterVerification()).toEqual({ google: "example-verification", other: { "msvalidate.01": "0123456789abcdef0123456789abcdef" } });
    process.env.GOOGLE_SITE_VERIFICATION = "<script>bad</script>";
    expect(webmasterVerification().google).toBeUndefined();
    process.env.VERCEL_ENV = "preview";
    expect(webmasterVerification()).toBeUndefined();
  } finally { process.env = current; }
});
