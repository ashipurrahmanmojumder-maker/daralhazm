import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/db";
import { invalidateProducts } from "@/src/lib/catalog-cache";
import { toAedMinorUnits } from "@/src/lib/checkout-money";

export async function lockOrder(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${id} FOR UPDATE`;
}

export async function queueOrderEmail(
  tx: Prisma.TransactionClient, orderId: string, event: "received" | "paid" | "cancelled" | "refunded",
  locale: "en" | "ar" = "en", refundId?: string,
) {
  const logicalEventKey = `${event}/${orderId}${refundId ? `/${refundId}` : ""}`;
  await tx.emailOutbox.upsert({
    where: { logicalEventKey }, update: {},
    create: { logicalEventKey, orderId, eventType: event, locale, templateVersion: 1 },
  });
}

export async function releaseDurableOrder(orderId: string, proof?: { attemptId: string; terminal: "EXPIRED" | "CANCELLED" } | "cancel-unattempted") {
  const released = await prisma.$transaction(async tx => {
    await lockOrder(tx, orderId);
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { paymentAttempts: true, items: { include: { inventoryReservation: true }, orderBy: { productId: "asc" } } },
    });
    if (!order || order.paymentStatus !== "PENDING" || !order.items.length ||
        (order.status !== "PENDING" && !(order.paymentMethod === "COD" && order.status === "PROCESSING"))) return false;
    if (proof && order.paymentMethod !== "STRIPE") return false;
    if (order.items.some(item => !item.inventoryReservation || item.inventoryReservation.quantity !== item.quantity ||
        item.inventoryReservation.consumedAt || item.inventoryReservation.releasedAt)) return false;
    const now = new Date();
    if (order.paymentMethod === "STRIPE") {
      if (order.stripePaymentId) return false;
      if (proof && proof !== "cancel-unattempted") {
        const changed = await tx.paymentAttempt.updateMany({
          where: { id: proof.attemptId, orderId, state: { in: ["CREATING", "OPEN", "UNCERTAIN"] } },
          data: { state: proof.terminal },
        });
        if (changed.count !== 1) return false;
      } else if (order.paymentAttempts.length || (proof !== "cancel-unattempted" &&
          order.items.some(i => i.inventoryReservation!.expiresAt > now))) {
        return false;
      }
    }
    for (const item of order.items) {
      const marked = await tx.inventoryReservation.updateMany({
        where: { orderItemId: item.id, releasedAt: null, consumedAt: null }, data: { releasedAt: now },
      });
      if (marked.count !== 1) throw new Error("Reservation changed during release");
      await tx.product.update({ where: { id: item.productId }, data: { quantity: { increment: item.quantity } } });
    }
    await tx.order.update({
      where: { id: orderId }, data: { status: "CANCELLED", paymentStatus: order.paymentMethod === "STRIPE" ? "FAILED" : "PENDING" },
    });
    await queueOrderEmail(tx, orderId, "cancelled");
    return true;
  });
  if (released) await invalidateProducts();
  return released;
}

export async function recordDurableCod(orderId: string, actor: string, requestKey: string, amountMinor: number, courierReference?: string) {
  return prisma.$transaction(async tx => {
    await lockOrder(tx, orderId);
    const previous = await tx.codCollection.findUnique({ where: { requestKey } });
    if (previous) return previous.orderId === orderId && previous.amountMinor === amountMinor ? previous.state : null;
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order || order.paymentMethod !== "COD" || order.status !== "DELIVERED" || order.paymentStatus !== "PENDING") return null;
    const state = toAedMinorUnits(order.totalAmount) === amountMinor ? "VERIFIED" : "DISCREPANCY";
    await tx.codCollection.create({ data: { orderId, operatorId: actor, requestKey, amountMinor, state, collectedAt: new Date(), courierReference } });
    if (state === "VERIFIED") await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "PAID" } });
    return state;
  });
}
