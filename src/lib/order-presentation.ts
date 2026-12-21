// Only the current 32-hex checkout references are case insensitive.
// Preserve legacy references exactly, including their case.
export function trackingReference(value: string) {
  const reference = value.trim();
  return /^#?[a-f0-9]{32}$/i.test(reference)
    ? reference.replace(/^#/, "").toLowerCase()
    : reference;
}

type Lookup = { id: string; email: string };

export function matchesTrackingRequest(request: Lookup | null, result?: Lookup | null) {
  return Boolean(request && result && request.id && request.email.trim() &&
    result.id === request.id &&
    result.email.trim().toLowerCase() === request.email.trim().toLowerCase());
}

export const trackingSteps = [
  { id: "PENDING", label: "Order Placed" },
  { id: "PROCESSING", label: "Processing" },
  { id: "SHIPPED", label: "On the Way" },
  { id: "DELIVERED", label: "Delivered" },
] as const;

export function orderTotalLabel(paymentStatus?: string | null) {
  return paymentStatus === "PAID" ? "Total Paid" : "Total Amount";
}

export function invoiceAmounts(order: {
  items: ReadonlyArray<{ price: number; quantity: number }>;
  deliveryCost?: number | null;
  codFee?: number | null;
  giftCardFee?: number | null;
  vatAmount?: number | null;
  discount?: number | null;
  totalAmount: number;
}) {
  // Use historical item prices and the final amount recorded at checkout.
  const subtotal = order.items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  return {
    subtotal: subtotal / 100,
    deliveryFee: order.deliveryCost ?? 0,
    codFee: order.codFee ?? 0,
    giftCardFee: order.giftCardFee ?? 0,
    taxAmount: order.vatAmount ?? 0,
    discount: order.discount ?? 0,
    totalAmount: order.totalAmount,
  };
}
