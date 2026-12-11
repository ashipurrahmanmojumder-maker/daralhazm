import { checkoutDiscount, discountApplies } from "@/src/lib/discount-scope";
import { hasMarketingConsent, planMarketingDelivery, retentionTotals } from "@/src/lib/marketing/retention";
import { marketingLinks, marketingToken, marketingTokenDigest } from "@/src/lib/marketing/links";
import { confirmedOrder, paidOrderAverage } from "@/src/lib/marketing/reporting";
import { whatsappSupportLink } from "@/src/lib/marketing/support";
import { retentionEmail, orderEmail } from "@/src/lib/transactional-email";

const now = Date.parse("2026-12-11T05:00:00Z");
const plan = {
  enabled: true, verified: true, optedIn: true, unsubscribed: false,
  kind: "cart-recovery", subjectKey: "opaque-subject", campaignKey: "campaign-v1",
  attempts: 0, alreadyAccepted: false, startedAt: now - 1000, now,
  cart: { expiresAt: now + 60_000, converted: false, lines: [{ active: true, quantity: 2, stock: 3 }] },
};

test("Marketing delivery requires opt-in and a bounded non-duplicate attempt", () => {
  const deliver = jest.fn();
  for (const update of [{ enabled: false }, { verified: false }, { optedIn: false },
    { unsubscribed: true }, { alreadyAccepted: true }, { attempts: 3 }, { startedAt: now - 12 * 3600_000 }]) {
    const job = planMarketingDelivery({ ...plan, ...update });
    if (job) deliver(job);
  }
  expect(deliver).not.toHaveBeenCalled();
  expect(planMarketingDelivery(plan)).toEqual(planMarketingDelivery({ ...plan, attempts: 1 }));
  expect(planMarketingDelivery({ ...plan, kind: "review-request" })).toBeNull();
});

test("Unsubscribe supersedes opt-in and converted, expired or unavailable carts are suppressed", () => {
  expect(hasMarketingConsent([])).toBe(false);
  expect(hasMarketingConsent([{ sequence: 2, action: "unsubscribe" }, { sequence: 1, action: "opt-in" }])).toBe(false);
  expect(hasMarketingConsent([{ sequence: 3, action: "opt-in" }, { sequence: 2, action: "unsubscribe" }])).toBe(true);
  for (const update of [{ converted: true }, { expiresAt: now }, { lines: [{ active: true, quantity: 2, stock: 1 }] }]) {
    expect(planMarketingDelivery({ ...plan, cart: { ...plan.cart, ...update } })).toBeNull();
  }
});

test("Both languages generate separate promotional templates with opaque same-origin unsubscribe", () => {
  const origin = "https://example.com";
  const { token, digest } = marketingToken();
  expect(digest).toBe(marketingTokenDigest(token));
  expect(digest).not.toContain(token);
  expect(marketingTokenDigest("private@example.com")).toBeNull();
  const links = { origin, action: marketingLinks(origin, token, "cart"), unsubscribe: marketingLinks(origin, token, "unsubscribe") };
  for (const locale of ["en", "ar"]) {
    for (const kind of ["welcome", "cart-recovery", "newsletter", "review-request"]) {
      const message = retentionEmail(kind, locale, kind === "cart-recovery" ? links : { ...links, action: origin + "/products" });
      expect(message.html).toContain(locale === "ar" ? 'dir="rtl"' : 'dir="ltr"');
      expect(message.text).toContain(links.unsubscribe);
    }
    for (const kind of ["received", "paid", "shipped", "delivered", "cancelled", "refunded"]) {
      expect(orderEmail(kind, { id: "fixture", name: "Anonymous fixture" }, locale).html).not.toContain("/email/unsubscribe");
    }
  }
  expect(() => retentionEmail("cart-recovery", "en", { ...links, action: "https://elsewhere.example/" })).toThrow("Invalid retention template links");
});

test("Retention segmentation uses net paid history and emits aggregate counts only", () => {
  const entry = { paid: true, cancelled: false, at: now - 10, netMinor: 12000, categories: ["perfumes"] };
  const result = retentionTotals([
    { key: "private-a", orders: [entry, { ...entry, categories: ["oud", "perfumes"] }] },
    { key: "private-b", orders: [{ ...entry, at: now - 100 * 86_400_000 }] },
    { key: "private-c", orders: [{ ...entry, paid: false }, { ...entry, cancelled: true }] },
  ], now, 90, 20000);
  expect(result).toEqual({ newCustomers: 1, returningCustomers: 1, highValueCustomers: 1, inactiveCustomers: 1,
    repeatPurchaseRate: .5, categoryCounts: { perfumes: 2, oud: 1 } });
  expect(JSON.stringify(result)).not.toContain("private");
});

test("Scoped discounts use authoritative line facts and reject mixed or unrelated carts", () => {
  const cart = [{ id: "oud", category: "Perfumes" }, { id: "gift", category: "Gifts" }];
  expect(discountApplies(cart, { categories: ["Perfumes"] })).toBe(false);
  expect(discountApplies(cart, { products: ["oud", "gift"], categories: ["Perfumes", "Gifts"] })).toBe(true);
  expect(discountApplies(cart, { products: ["oud"] })).toBe(false);
  expect(checkoutDiscount(120, { discountType: "PERCENTAGE", discountValue: 10, maximumDiscount: 8 })).toEqual({ amount: 8, freeShipping: false });
  expect(checkoutDiscount(120, { discountType: "FIXED_AMOUNT", discountValue: 200 })).toEqual({ amount: 120, freeShipping: false });
  expect(checkoutDiscount(120, { discountType: "FREE_SHIPPING", discountValue: 0 })).toEqual({ amount: 0, freeShipping: true });
  expect(checkoutDiscount(120, { discountType: "PERCENTAGE", discountValue: 101 })).toBeNull();
});

test("Confirmed reporting scope and AOV exclude pending COD from the revenue definition", () => {
  expect(confirmedOrder).toEqual({ paymentStatus: "PAID", status: { not: "CANCELLED" } });
  expect(paidOrderAverage(100, 3)).toBe(33.33);
  expect(paidOrderAverage(0, 0)).toBeNull();
});

test("WhatsApp link accepts only an explicit international phone number and has no message parameter", () => {
  expect(whatsappSupportLink()).toBeUndefined();
  expect(whatsappSupportLink("+971500000000")).toBe("https://wa.me/971500000000");
  expect(whatsappSupportLink("+971500000000?text=private")).toBeUndefined();
});
