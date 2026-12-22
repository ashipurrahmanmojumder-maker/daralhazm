import type { Prisma } from "@prisma/client";
import { toAedMinorUnits } from "./checkout-money";

type Command = {
  orderId: string;
  requestKey: string;
  expected: "PENDING" | "PROCESSING" | "SHIPPED" | "DELIVERED";
} & (
  | { action: "PROCESSING" | "SHIPPED" | "DELIVERED" }
  | { action: "CANCELLED"; reason: string; legacyVerified: boolean }
  | { action: "COLLECT"; receivedMinor: number; courierReference: string; correctionReason?: string }
);

const next = { PENDING: "PROCESSING", PROCESSING: "SHIPPED", SHIPPED: "DELIVERED", DELIVERED: "COLLECT" };

// Called only within a transaction. Every conflict after a write must throw to roll back.
export async function applyCod(tx: Prisma.TransactionClient, operatorId: string, input: Command) {
  const { orderId, requestKey, action, expected } = input;
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${orderId} FOR UPDATE`;
  const reason = action === "CANCELLED" ? input.reason.trim()
    : action === "COLLECT" ? input.correctionReason?.trim() || null : null;
  const legacyVerified = action === "CANCELLED" && input.legacyVerified;
  const receivedMinor = action === "COLLECT" ? input.receivedMinor : null;
  const courierReference = action === "COLLECT" ? input.courierReference.trim() : null;
  const previous = await tx.codEvent.findUnique({ where: { requestKey } });
  if (previous) {
    const same = previous.orderId === orderId && previous.operatorId === operatorId &&
      previous.before === expected && previous.reason === reason && previous.legacyVerified === legacyVerified &&
      previous.receivedMinor === receivedMinor && previous.courierReference === courierReference &&
      (action === "COLLECT" ? ["VERIFIED", "DISCREPANCY"].includes(previous.outcome) : previous.outcome === action);
    return same ? previous.outcome : null;
  }
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      paymentMethod: true, stripePaymentId: true, status: true, paymentStatus: true, totalAmount: true,
      paymentAttempts: { take: 1, select: { id: true } },
      codCollections: { select: { state: true, courierReference: true, amountMinor: true } },
      items: { orderBy: [{ productId: "asc" }, { id: "asc" }],
        select: { id: true, productId: true, quantity: true, inventoryReservation: true } },
    },
  });
  if (!order || order.paymentMethod !== "COD" || order.stripePaymentId !== null ||
      order.paymentAttempts.length || order.codCollections.some(row => row.state !== "DISCREPANCY") ||
      order.paymentStatus !== "PENDING" || order.status !== expected) return null;
  if (action === "CANCELLED") {
    if (!reason || (expected !== "PENDING" && expected !== "PROCESSING")) return null;
  } else if (next[expected] !== action) return null;

  const event = { requestKey, orderId, operatorId, before: expected, reason, legacyVerified, receivedMinor, courierReference };
  const now = new Date();
  if (action === "COLLECT") {
    const expectedMinor = toAedMinorUnits(order.totalAmount);
    if (expectedMinor === null || receivedMinor === null ||
        !Number.isSafeInteger(receivedMinor) || receivedMinor < 0 || receivedMinor > 99_999_999 || !courierReference) return null;
    // The order lock also serializes retries from different tabs with fresh request keys.
    // Check every version of this reference, including superseded discrepancies.
    const identity = courierReference.normalize("NFC").toLowerCase();
    const prior = order.codCollections.filter(row =>
      row.courierReference?.trim().normalize("NFC").toLowerCase() === identity);
    if (prior.some(row => row.amountMinor === receivedMinor)) return null;
    if (prior.length ? !reason || reason.length < 3 || reason.length > 240 : reason !== null) return null;

    // An exact zero confirms no cash was due. Any excess remains a discrepancy.
    const state = receivedMinor === expectedMinor ? "VERIFIED" : "DISCREPANCY";
    await tx.codCollection.create({ data: {
      orderId, operatorId, requestKey, amountMinor: receivedMinor, state, collectedAt: now, courierReference,
    } });
    if (state === "VERIFIED") {
      await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "PAID" } });
    }
    await tx.codEvent.create({ data: { ...event, after: expected, expectedMinor, outcome: state } });
    return state;
  }

  const legacy = order.items.every(item => !item.inventoryReservation);
  if (!order.items.length || order.items.some(item => {
    const r = item.inventoryReservation;
    return !Number.isSafeInteger(item.quantity) || item.quantity <= 0 ||
      (!legacy && (!r || r.quantity !== item.quantity || r.releasedAt ||
        Boolean(r.consumedAt) !== (expected === "SHIPPED")));
  })) return null;
  if (action === "CANCELLED" && legacy !== legacyVerified) return null;
  let restoredUnits = 0;
  if (action === "CANCELLED" || action === "SHIPPED") {
    for (const item of order.items) {
      if (!legacy) {
        const result = await tx.inventoryReservation.updateMany({
          where: { orderItemId: item.id, quantity: item.quantity, releasedAt: null, consumedAt: null },
          data: action === "SHIPPED" ? { consumedAt: now } : { releasedAt: now },
        });
        if (result.count !== 1) throw new Error("Reservation conflict");
      }
      if (action === "CANCELLED") {
        await tx.product.update({ where: { id: item.productId }, data: { quantity: { increment: item.quantity } } });
        restoredUnits += item.quantity;
      }
    }
  }
  await tx.order.update({ where: { id: orderId }, data: { status: action } });
  await tx.codEvent.create({ data: { ...event, after: action, restoredUnits, outcome: action } });
  return action;
}
