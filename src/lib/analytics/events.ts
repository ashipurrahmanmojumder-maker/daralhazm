import { storefrontPath } from "@/src/i18n/locale";

export type Consent = { analytics: boolean; marketing: boolean };
export const deniedConsent: Consent = { analytics: false, marketing: false };
export type Item = { item_id: string; price: number; quantity: number; discount?: number };
export type Ecommerce = { currency: "AED"; value: number; items: Item[] };
export type Purchase = Ecommerce & { transaction_id: string; tax: number; shipping: number };
export type ItemsEvent = "view_item_list" | "select_item" | "view_item" | "add_to_wishlist" |
  "add_to_cart" | "remove_from_cart" | "view_cart" | "begin_checkout" |
  "add_shipping_info" | "add_payment_info";
export type AnalyticsEvent =
  | { event: "page_view"; page_path: string }
  | { event: "search"; search_term: "(redacted)" }
  | { event: ItemsEvent; ecommerce: Ecommerce & { item_list_id?: string; shipping_tier?: string; payment_type?: string } }
  | { event: "purchase"; ecommerce: Purchase }
  | { event: "refund"; ecommerce: Purchase; refund_id: string };

export function analyticsPath(pathname: string) {
  const path = storefrontPath(pathname);
  if (!/^\/(?:products(?:\/[a-z0-9-]+)?|collections\/[a-z0-9-]+|about|contact|delivery|privacy|terms|cookies|occasions|cart|checkout|wishlist)?$/.test(path) ||
      /-preview$/i.test(path)) return null;
  return path;
}

export function safeItemId(id: string) {
  return /^(?:[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}|c[a-z0-9]{24})$/i.test(id);
}

export function commerceItems(lines: readonly { product: { id: string; price: number }; quantity: number }[]): Ecommerce | null {
  if (!lines.length || lines.length > 200) return null;
  const items = lines.map(({ product, quantity }) => ({ item_id: product.id, price: product.price, quantity }));
  if (items.some(item => !safeItemId(item.item_id) || !Number.isFinite(item.price) ||
    item.price < 0 || item.price > 999_999 || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 || item.quantity > 100_000)) return null;
  return { currency: "AED", items, value: Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100 };
}

const campaignKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_id", "utm_content"] as const;
const approvedCampaigns = (process.env.NEXT_PUBLIC_ANALYTICS_CAMPAIGN_CODES ?? "").split(",")
  .filter(code => /^dha-[a-z0-9-]{1,32}$/.test(code));
export function campaignParams(query: string, campaignCodes: readonly string[] = approvedCampaigns) {
  const input = new URLSearchParams(query);
  return Object.fromEntries(campaignKeys.flatMap(key => {
    const value = input.get(key);
    const allowed = key === "utm_source" ? /^(?:google|bing|newsletter|instagram|facebook|chatgpt\.com)$/.test(value ?? "") :
      key === "utm_medium" ? /^(?:search|organic|email|social|paid|referral)$/.test(value ?? "") :
      Boolean(value && campaignCodes.includes(value) && /^dha-[a-z0-9-]{1,32}$/.test(value));
    return value && allowed
      ? [[key, value]] : [];
  }));
}

export function analyticsDestination(mode?: string, ga4Id?: string, gtmId?: string) {
  if (mode === "ga4" && ga4Id && /^G-[A-Z0-9]+$/.test(ga4Id)) return { mode, id: ga4Id } as const;
  if (mode === "gtm" && gtmId && /^GTM-[A-Z0-9]+$/.test(gtmId)) return { mode, id: gtmId } as const;
  return null;
}

export function analyticsSink(
  destination: NonNullable<ReturnType<typeof analyticsDestination>>,
  transport: { push: (message: object) => void; gtag: (...command: unknown[]) => void; origin: string },
) {
  return (message: Record<string, unknown>) => {
    if (destination.mode === "gtm") {
      transport.push(message);
      return;
    }
    const { event, ecommerce, consent, page_path, utm_source, utm_medium, utm_campaign, utm_id, utm_content, ...context } = message;
    if (event === "dha_consent") transport.gtag("consent", "update", consent);
    else if (typeof event === "string") transport.gtag("event", event, {
      ...context, ...(typeof ecommerce === "object" && ecommerce),
      ...(typeof utm_source === "string" && { campaign_source: utm_source }),
      ...(typeof utm_medium === "string" && { campaign_medium: utm_medium }),
      ...(typeof utm_campaign === "string" && { campaign_name: utm_campaign }),
      ...(typeof utm_id === "string" && { campaign_id: utm_id }),
      ...(typeof utm_content === "string" && { campaign_content: utm_content }),
      ...(typeof page_path === "string" && { page_location: new URL(page_path, transport.origin).href, page_referrer: "" }),
      send_to: destination.id,
    });
  };
}

export function consentSignals(consent: Consent) {
  return {
    analytics_storage: consent.analytics ? "granted" : "denied",
    ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
  } as const;
}

export function createAnalyticsBridge(send: (message: Record<string, unknown>) => void, enabled: boolean) {
  let consent = deniedConsent;
  return {
    consent(next: Consent) {
      consent = next;
      if (enabled) send({ event: "dha_consent", consent: consentSignals(next) });
    },
    emit(event: AnalyticsEvent, path: string, locale: "en" | "ar", campaign: Record<string, string> = {}) {
      const safePath = analyticsPath(path);
      if (!enabled || !consent.analytics ||
          (!safePath && !(storefrontPath(path) === "/checkout/success" && event.event === "purchase"))) return false;
      const visiblePath = safePath ?? "/checkout/success";
      const page_path = locale === "ar" ? "/ar" + (visiblePath === "/" ? "" : visiblePath) : visiblePath;
      let payload: object;
      if (event.event === "page_view") {
        payload = { event: "page_view" };
      } else if (event.event === "search") {
        payload = { event: "search", search_term: "(redacted)" };
      } else {
        const commerce = event.ecommerce;
        const items = commerce.items.map(({ item_id, price, quantity, discount }) => ({
          item_id, price, quantity, ...(typeof discount === "number" && { discount }),
        }));
        const ecommerce = { currency: "AED", value: commerce.value, items };
        if (event.event === "purchase" || event.event === "refund") {
          const { transaction_id, tax, shipping } = event.ecommerce;
          payload = { event: event.event, ecommerce: { ...ecommerce, transaction_id, tax, shipping },
            ...(event.event === "refund" && { refund_id: event.refund_id }) };
        } else {
          const { item_list_id, shipping_tier, payment_type } = event.ecommerce;
          payload = { event: event.event, ecommerce: { ...ecommerce, item_list_id, shipping_tier, payment_type } };
        }
        send({ ecommerce: null });
      }
      send({ ...payload, page_path, locale: locale === "ar" ? "ar-AE" : "en-AE", ...campaignParams(new URLSearchParams(campaign).toString()) });
      return true;
    },
  };
}

export function publishOnce(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">, key: string, emit: () => boolean) {
  if (storage.getItem(key)) return false;
  storage.setItem(key, "1");
  let sent = false;
  try {
    sent = emit();
    return sent;
  } finally {
    if (!sent) storage.removeItem(key);
  }
}
