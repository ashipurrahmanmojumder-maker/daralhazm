import { analyticsDestination, analyticsPath, analyticsSink, campaignParams, commerceItems, createAnalyticsBridge, deniedConsent, publishOnce, type AnalyticsEvent, type Consent, type ItemsEvent } from "./events";

const consentKey = "dha-consent-v1";
const campaignKey = "dha-campaign-v1";
const destination = analyticsDestination(process.env.NEXT_PUBLIC_ANALYTICS_MODE, process.env.NEXT_PUBLIC_GA4_ID, process.env.NEXT_PUBLIC_GTM_ID);
const bridgeEnabled = process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_VERCEL_ENV === "production" &&
  process.env.NEXT_PUBLIC_ANALYTICS_BRIDGE_ENABLED === "true" && Boolean(destination);

const bridge = createAnalyticsBridge(message => {
  if (!destination) return;
  const host = window as Window & { dataLayer?: object[]; gtag?: (...command: unknown[]) => void };
  analyticsSink(destination, {
    origin: window.location.origin,
    push: entry => { (host.dataLayer ??= []).push(entry); },
    gtag: (...command) => {
      if (!host.gtag) throw new Error("Analytics destination is inactive");
      host.gtag(...command);
    },
  })(message);
}, bridgeEnabled);

let consent = deniedConsent;
let loaded = false;
let campaign: Record<string, string> = {};

export function readConsent(): Consent {
  if (loaded || typeof window === "undefined") return consent;
  loaded = true;
  window.addEventListener("storage", event => {
    if (event.key !== consentKey && event.key !== null) return;
    loaded = false;
    consent = deniedConsent;
    readSavedConsent();
    if (!consent.analytics) {
      campaign = {};
      try { sessionStorage.removeItem(campaignKey); } catch { /* Storage may be disabled. */ }
    }
  });
  return readSavedConsent();
}

function readSavedConsent() {
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(consentKey) ?? "null");
    if (saved) consent = { analytics: saved.analytics === true, marketing: saved.marketing === true };
  } catch {
    // Storage may be disabled.
  }
  try { bridge.consent(consent); } catch { /* Analytics must not interrupt the storefront. */ }
  return consent;
}

export function saveConsent(next: Consent) {
  readConsent();
  loaded = true;
  consent = next;
  try { bridge.consent(next); } catch { /* Analytics must not interrupt the storefront. */ }
  try {
    localStorage.setItem(consentKey, JSON.stringify(next));
    if (!next.analytics) sessionStorage.removeItem(campaignKey);
  } catch {
    // The in-memory choice still applies.
  }
  if (!next.analytics) campaign = {};
}

let lastPage: string | null = null;
export function observeAnalyticsPage() {
  if (!bridgeEnabled || !readConsent().analytics) {
    lastPage = null;
    return;
  }
  const path = analyticsPath(window.location.pathname);
  if (!path) {
    lastPage = null;
    return;
  }
  const entries = campaignParams(window.location.search);
  if (Object.keys(entries).length) campaign = entries;
  try {
    if (Object.keys(entries).length) sessionStorage.setItem(campaignKey, new URLSearchParams(entries).toString());
    else if (!Object.keys(campaign).length) campaign = campaignParams(sessionStorage.getItem(campaignKey) ?? "");
  } catch {
    // Keep attribution in memory for this page.
  }
  if (lastPage !== window.location.pathname) {
    lastPage = window.location.pathname;
    trackAnalytics({ event: "page_view", page_path: lastPage });
  }
}

export function trackAnalytics(event: AnalyticsEvent) {
  if (!canTrackAnalytics()) return false;
  const path = window.location.pathname;
  try { return bridge.emit(event, path, /^\/ar(?:\/|$)/.test(path) ? "ar" : "en", campaign); }
  catch { return false; }
}

export function canTrackAnalytics() {
  return bridgeEnabled && typeof window !== "undefined" && readConsent().analytics;
}

export function trackItems(event: ItemsEvent, lines: Parameters<typeof commerceItems>[0],
  options?: { shipping_tier?: "STANDARD" | "EXPRESS" | "SCHEDULED"; payment_type?: "STRIPE" | "COD" }) {
  if (!canTrackAnalytics()) return false;
  const commerce = commerceItems(lines);
  if (!commerce) return false;
  const list = event === "view_item_list" || event === "select_item";
  const item_list_id = list ? analyticsPath(window.location.pathname) ?? undefined : undefined;
  return trackAnalytics({ event, ecommerce: { ...commerce, ...options, ...(item_list_id && { item_list_id }) } });
}

export async function trackPurchase(ecommerce: Extract<AnalyticsEvent, { event: "purchase" }>["ecommerce"]) {
  if (!canTrackAnalytics() || !navigator.locks ||
      !/^[a-f0-9]{32}$/.test(ecommerce.transaction_id)) return false;
  const key = "dha-purchase:" + ecommerce.transaction_id;
  try {
    return await navigator.locks.request(key, () => canTrackAnalytics() && publishOnce(
      window.localStorage, key, () => trackAnalytics({ event: "purchase", ecommerce }),
    ));
  } catch {
    return false;
  }
}
