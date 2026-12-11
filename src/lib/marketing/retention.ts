export type MarketingTemplate = "welcome" | "cart-recovery" | "newsletter" | "review-request";

export function planMarketingDelivery(input: {
  enabled: boolean; verified: boolean; optedIn: boolean; unsubscribed: boolean;
  kind: MarketingTemplate; subjectKey: string; campaignKey: string; attempts: number;
  startedAt: number; now: number; alreadyAccepted: boolean;
  cart?: { expiresAt: number; converted: boolean; lines: { quantity: number; stock: number; active: boolean }[] };
  delivered?: boolean;
}) {
  if (!input.enabled || !input.verified || !input.optedIn || input.unsubscribed ||
      input.alreadyAccepted || !Number.isSafeInteger(input.attempts) || input.attempts < 0 || input.attempts >= 3 ||
      !Number.isFinite(input.now - input.startedAt) || input.now < input.startedAt || input.now - input.startedAt >= 12 * 3600_000 ||
      ![input.subjectKey, input.campaignKey].every(key => /^[a-z0-9-]{1,64}$/.test(key))) return null;
  const cart = input.cart;
  if (input.kind === "cart-recovery" && (!cart || !Number.isFinite(cart.expiresAt) || cart.expiresAt <= input.now ||
      cart.converted || !cart.lines.length || cart.lines.some(line => !line.active ||
        !Number.isSafeInteger(line.quantity) || line.quantity < 1 || !Number.isSafeInteger(line.stock) || line.stock < line.quantity))) return null;
  if (input.kind === "review-request" && !input.delivered) return null;
  return { key: `marketing/${input.kind}/${input.campaignKey}/${input.subjectKey}` };
}

// Consent events are ordered by their persisted sequence, never by a client clock.
export function hasMarketingConsent(events: readonly { sequence: number; action: "opt-in" | "unsubscribe" }[]) {
  return events.reduce<(typeof events)[number] | undefined>((latest, event) =>
    !latest || latest.sequence < event.sequence ||
    (latest.sequence === event.sequence && event.action === "unsubscribe") ? event : latest, undefined)?.action === "opt-in";
}

export type CustomerFacts = {
  key: string;
  orders: readonly { paid: boolean; cancelled: boolean; at: number; netMinor: number; categories: readonly string[] }[];
};

export function retentionTotals(customers: readonly CustomerFacts[], now: number, inactiveDays: number, highValueMinor: number) {
  if (!Number.isFinite(now) || !Number.isSafeInteger(inactiveDays) || inactiveDays <= 0 ||
      !Number.isSafeInteger(highValueMinor) || highValueMinor <= 0) throw new Error("Invalid retention criteria");
  let newCustomers = 0, returningCustomers = 0, highValueCustomers = 0, inactiveCustomers = 0;
  const categoryCounts = new Map<string, number>();
  const seen = new Set<string>();
  for (const customer of customers) {
    if (seen.has(customer.key)) throw new Error("Duplicate customer aggregate");
    seen.add(customer.key);
    const orders = customer.orders.filter(order => order.paid && !order.cancelled && Number.isFinite(order.at) &&
      order.at <= now && Number.isSafeInteger(order.netMinor) && order.netMinor > 0);
    if (!orders.length) continue;
    if (orders.length === 1) newCustomers++;
    else returningCustomers++;
    if (orders.reduce((total, order) => total + order.netMinor, 0) >= highValueMinor) highValueCustomers++;
    if (orders.every(order => order.at < now - inactiveDays * 86_400_000)) inactiveCustomers++;
    for (const category of new Set(orders.flatMap(order => [...order.categories]))) {
      if (category) categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
    }
  }
  const total = newCustomers + returningCustomers;
  return { newCustomers, returningCustomers, highValueCustomers, inactiveCustomers,
    repeatPurchaseRate: total ? returningCustomers / total : null, categoryCounts: Object.fromEntries(categoryCounts) };
}
