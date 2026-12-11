import { createHash } from "node:crypto";
import { safeItemId, type Item, type Purchase } from "./events";

type OrderFacts = {
  id: string; paymentStatus: string; status: string; paymentMethod: string;
  totalAmount: number; discount: number; deliveryCost: number; vatAmount: number;
  giftCardFee: number; codFee: number; items: { productId: string; price: number; quantity: number }[];
};

function transactionId(orderId: string) {
  return createHash("sha256").update("daralhazm:analytics:" + orderId).digest("hex").slice(0, 32);
}

function cents(value: number) {
  const amount = Math.round(value * 100);
  return Number.isSafeInteger(amount) && amount >= 0 && amount <= 99_999_999 ? amount : null;
}

export function paidPurchase(order: OrderFacts): Purchase | null {
  if (order.paymentStatus !== "PAID" || order.status === "CANCELLED" ||
      !["COD", "STRIPE"].includes(order.paymentMethod) || !order.items.length || order.items.length > 100) return null;
  const [discount, shipping, tax, cod, gift, total] =
    [order.discount, order.deliveryCost, order.vatAmount, order.codFee, order.giftCardFee, order.totalAmount].map(cents);
  if (discount === null || shipping === null || tax === null || cod === null || gift === null || total === null) return null;
  const rows = order.items.map(item => ({ ...item, unit: cents(item.price) }))
    .sort((a, b) => a.productId.localeCompare(b.productId) || a.price - b.price || a.quantity - b.quantity);
  if (rows.some(row => row.unit === null || !safeItemId(row.productId) ||
      !Number.isSafeInteger(row.quantity) || row.quantity <= 0 || row.quantity > 100_000)) return null;
  const gross = rows.reduce((sum, row) => sum + row.unit! * row.quantity, 0);
  if (gross > 99_999_999 || discount > gross || gross - discount + shipping + tax + cod + gift !== total) return null;

  let allocated = 0;
  let cumulative = 0;
  const items: Item[] = [];
  for (const { productId, unit, quantity } of rows) {
    cumulative += unit! * quantity;
    // Cumulative integer allocation preserves the exact invoice discount, including a remainder cent.
    const next = gross ? Number((BigInt(cumulative) * BigInt(discount)) / BigInt(gross)) : 0;
    const lineDiscount = next - allocated;
    allocated = next;
    const baseDiscount = Math.floor(lineDiscount / quantity);
    const remainder = lineDiscount % quantity;
    items.push({ item_id: productId, price: (unit! - baseDiscount) / 100, quantity: quantity - remainder,
      ...(baseDiscount > 0 && { discount: baseDiscount / 100 }) });
    if (remainder) items.push({ item_id: productId, price: (unit! - baseDiscount - 1) / 100,
      quantity: remainder, discount: (baseDiscount + 1) / 100 });
  }
  return { transaction_id: transactionId(order.id), currency: "AED", value: (gross - discount) / 100,
    shipping: shipping / 100, tax: tax / 100, items };
}

/** Only use a succeeded refund and explicit accounting allocation from a trusted server workflow. */
export function confirmedRefund(refund: {
  id: string; orderId: string; status: string; amountMinor: number;
  merchandiseMinor: number; shippingMinor: number; taxMinor: number; otherMinor: number;
}) {
  const amounts = [refund.merchandiseMinor, refund.shippingMinor, refund.taxMinor, refund.otherMinor];
  if (!refund.id || !refund.orderId || refund.status !== "SUCCEEDED" || !Number.isSafeInteger(refund.amountMinor) ||
      refund.amountMinor <= 0 || !amounts.every(value => Number.isSafeInteger(value) && value >= 0) ||
      amounts.reduce((total, amount) => total + amount, 0) !== refund.amountMinor) return null;
  return { event: "refund" as const, refund_id: transactionId("refund:" + refund.id), ecommerce: {
    transaction_id: transactionId(refund.orderId), currency: "AED" as const,
    value: refund.merchandiseMinor / 100, shipping: refund.shippingMinor / 100, tax: refund.taxMinor / 100, items: [],
  } };
}
