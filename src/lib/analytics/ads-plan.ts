import { safeItemId, type AnalyticsEvent, type Purchase } from "./events";
import { confirmedRefund, paidPurchase } from "./purchase";
import { toAedMinorUnits } from "@/src/lib/checkout-money";

type MarketingApproval = { enabled: boolean; marketingConsent: boolean; mode: "gtm" | "ga4" };
type CodVerification = { orderId: string; state: string; amountMinor: number };

const allowed = (policy: MarketingApproval) => policy.enabled && policy.marketingConsent && policy.mode === "gtm";

const funnelEvents = {
  view_item: "dha_ads_view_item",
  add_to_cart: "dha_ads_add_to_cart",
  begin_checkout: "dha_ads_begin_checkout",
} as const;

export function adsFunnelEvent(policy: MarketingApproval, event: AnalyticsEvent) {
  if (!allowed(policy) || (event.event !== "view_item" && event.event !== "add_to_cart" && event.event !== "begin_checkout")) return null;
  const ids = [...new Set(event.ecommerce.items.map(item => item.item_id))];
  if (!ids.length || ids.length > 200 || ids.some(id => !safeItemId(id))) return null;
  return { event: funnelEvents[event.event], ads: { item_ids: ids, currency: "AED" as const } };
}

export function adsPurchaseEvent(policy: MarketingApproval, order: Parameters<typeof paidPurchase>[0], cod?: CodVerification) {
  if (!allowed(policy)) return null;
  const purchase = paidPurchase(order);
  if (!purchase || purchase.value <= 0) return null;
  if (order.paymentMethod === "COD" && (order.status !== "DELIVERED" || !cod || cod.orderId !== order.id || cod.state !== "VERIFIED" ||
      cod.amountMinor !== toAedMinorUnits(order.totalAmount))) return null;
  return {
    event: order.paymentMethod === "COD" ? "dha_ads_cod_collected" : "dha_ads_purchase",
    ads: { transaction_id: purchase.transaction_id, value: purchase.value, currency: purchase.currency },
  };
}

export function adsRefundAdjustment(policy: MarketingApproval, input: {
  purchase: Pick<Purchase, "transaction_id" | "value" | "currency">;
  refund: Parameters<typeof confirmedRefund>[0];
  previouslyRefundedMerchandiseMinor: number;
  confirmedAt: Date;
}) {
  if (!allowed(policy)) return null;
  const { purchase, refund, previouslyRefundedMerchandiseMinor, confirmedAt } = input;
  const credited = confirmedRefund(refund);
  const original = toAedMinorUnits(purchase.value);
  if (!credited || credited.ecommerce.transaction_id !== purchase.transaction_id || purchase.currency !== "AED" ||
      !original || !Number.isSafeInteger(previouslyRefundedMerchandiseMinor) ||
      previouslyRefundedMerchandiseMinor < 0 || refund.merchandiseMinor <= 0 ||
      !Number.isFinite(confirmedAt.valueOf())) return null;
  const remaining = original - previouslyRefundedMerchandiseMinor - refund.merchandiseMinor;
  if (remaining < 0) return null;
  return {
    adjustment_id: credited.refund_id,
    transaction_id: purchase.transaction_id,
    adjustment_time: confirmedAt.toISOString(),
    adjustment_type: remaining === 0 ? "RETRACT" as const : "RESTATE" as const,
    ...(remaining > 0 && { value: remaining / 100, currency: "AED" as const }),
  };
}

// In a future worker, claim these keys in a durable unique ledger before provider delivery.
export function adsPurchaseKey(conversion: NonNullable<ReturnType<typeof adsPurchaseEvent>>) {
  return "ads-purchase:" + conversion.ads.transaction_id;
}
