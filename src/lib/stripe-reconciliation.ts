import type Stripe from "stripe";
import { prisma } from "@/src/lib/db";
import { minimumStripeAedMinor, toAedMinorUnits } from "@/src/lib/checkout-money";
import { checkoutExpiry, releaseOrderReservation, reservationVersion } from "@/src/lib/order-lifecycle";

export async function reconcileExpiredCheckout(stripe: Stripe, sessionId: string, orderId: string) {
  if (!sessionId.startsWith("cs_test_")) return false;
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentMethod !== "STRIPE" || order.status !== "PENDING" ||
      order.paymentStatus !== "PENDING" || order.stripePaymentId) return false;
  const deadline = checkoutExpiry(order.createdAt);
  const amount = toAedMinorUnits(order.totalAmount);
  if (Date.now() < deadline * 1000 || amount === null || amount < minimumStripeAedMinor) return false;
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
  if (session.livemode !== false || session.mode !== "payment" || session.status !== "expired" ||
      session.payment_status !== "unpaid" || session.metadata?.orderId !== orderId ||
      session.metadata?.reservationVersion !== reservationVersion || session.expires_at !== deadline ||
      session.currency !== "aed" || session.amount_total !== amount) return false;
  const intent = session.payment_intent;
  if (typeof intent === "string") throw new Error("Unable to validate expired checkout intent");
  if (intent && (intent.livemode !== false || intent.status !== "canceled" || intent.amount_received !== 0 ||
      intent.metadata.orderId !== orderId || intent.metadata.reservationVersion !== reservationVersion)) {
    if (intent.status === "succeeded" || intent.amount_received > 0) return false;
    throw new Error("Expired checkout intent has not been canceled");
  }
  return releaseOrderReservation({ id: orderId, paymentMethod: "STRIPE", stripePaymentId: null, status: "PENDING" });
}

export async function reconcileStripeRefund(stripe: Stripe, intentId: string, expectedOrderId?: string) {
  const intent = await stripe.paymentIntents.retrieve(intentId);
  const orderId = intent.metadata.orderId;
  if (!orderId || (expectedOrderId && orderId !== expectedOrderId) || intent.livemode !== false ||
      intent.status !== "succeeded" || intent.currency !== "aed") return null;
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentMethod !== "STRIPE") return null;
  const total = toAedMinorUnits(order.totalAmount);
  if (total === null || total < minimumStripeAedMinor || total !== intent.amount || total !== intent.amount_received) return null;
  const intentAlreadyRecorded = order.stripePaymentId === intent.id;
  const awaitingSuccess = !order.stripePaymentId && order.paymentStatus === "PENDING" && order.status === "PENDING" &&
    intent.metadata.reservationVersion === reservationVersion;
  if (!intentAlreadyRecorded && !awaitingSuccess) return null;
  let refundedMinor = 0;
  for await (const refund of stripe.refunds.list({ payment_intent: intent.id, limit: 100 })) {
    if (refund.status !== "succeeded") continue;
    if (refund.currency !== "aed" || !Number.isSafeInteger(refund.amount) || refund.amount <= 0) {
      throw new Error("Unexpected refund amount");
    }
    refundedMinor += refund.amount;
    if (refundedMinor > total) throw new Error("Refund total exceeds payment");
  }
  if (refundedMinor === total) {
    await prisma.order.updateMany({
      where: {
        id: orderId, paymentMethod: "STRIPE", totalAmount: order.totalAmount,
        OR: [
          { stripePaymentId: intent.id, paymentStatus: "PAID" },
          ...(awaitingSuccess ? [{ stripePaymentId: null, paymentStatus: "PENDING" as const, status: "PENDING" as const }] : []),
        ],
      },
      data: { paymentStatus: "REFUNDED", stripePaymentId: intent.id },
    });
  }
  return { refundedMinor, state: refundedMinor === total ? "full" : refundedMinor > 0 ? "partial" : "none" };
}
