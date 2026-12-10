import type Stripe from "stripe";
import type { PaymentAttempt, Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/db";
import { lockOrder, queueOrderEmail, releaseDurableOrder } from "@/src/lib/durable-order";
import { toAedMinorUnits } from "@/src/lib/checkout-money";

export async function openDurableCheckout(stripe: Stripe, orderId: string, params: Stripe.Checkout.SessionCreateParams) {
  const account = await stripe.accounts.retrieve();
  const attempt = await prisma.$transaction(async tx => {
    await lockOrder(tx, orderId);
    const order = await tx.order.findUnique({
      where: { id: orderId }, include: { items: { include: { inventoryReservation: true } }, paymentAttempts: true },
    });
    if (!order || order.paymentMethod !== "STRIPE" || order.status !== "PENDING" || order.paymentStatus !== "PENDING" ||
        !order.items.length || order.items.some(item => !item.inventoryReservation ||
          item.inventoryReservation.quantity !== item.quantity || item.inventoryReservation.releasedAt || item.inventoryReservation.consumedAt)) return null;
    const existing = order.paymentAttempts[0];
    if (existing) return existing.sandbox && existing.providerAccount === account.id &&
      ["CREATING", "OPEN", "UNCERTAIN"].includes(existing.state) ? existing : null;
    const expectedMinor = toAedMinorUnits(order.totalAmount);
    if (expectedMinor === null || expectedMinor < 200 || !params.expires_at ||
        params.line_items?.[0]?.price_data?.unit_amount !== expectedMinor) return null;
    return tx.paymentAttempt.create({
      data: {
        orderId, providerAccount: account.id, sandbox: true, generation: 1, idempotencyKey: `daralhazm-checkout/${orderId}`,
        expectedMinor, expiresAt: new Date(params.expires_at * 1000), nextReconcileAt: new Date(params.expires_at * 1000),
      },
    });
  });
  if (!attempt || attempt.expiresAt.getTime() <= Date.now()) return null;
  const metadata = { orderId, paymentAttemptId: attempt.id };
  // An ambiguous creation can only be retried with the originally reserved provider key.
  const session = attempt.checkoutSessionId
    ? await stripe.checkout.sessions.retrieve(attempt.checkoutSessionId)
    : await stripe.checkout.sessions.create({ ...params, metadata, payment_intent_data: { metadata } }, { idempotencyKey: attempt.idempotencyKey });
  if (!matchesSession(session, attempt)) throw new Error("Checkout session mismatch");
  if (!session.url || session.status !== "open") return null;
  const changed = await prisma.paymentAttempt.updateMany({
    where: {
      id: attempt.id, state: { in: ["CREATING", "OPEN", "UNCERTAIN"] },
      OR: [{ checkoutSessionId: null }, { checkoutSessionId: session.id }],
    },
    data: { checkoutSessionId: session.id, state: "OPEN" },
  });
  return changed.count === 1 ? session : null;
}

function matchesSession(session: Stripe.Checkout.Session, attempt: PaymentAttempt) {
  return session.livemode === false && session.id.startsWith("cs_test_") && session.mode === "payment" &&
    session.metadata?.orderId === attempt.orderId && session.metadata?.paymentAttemptId === attempt.id &&
    session.amount_total === attempt.expectedMinor && session.currency === "aed" &&
    session.expires_at === Math.floor(attempt.expiresAt.getTime() / 1000);
}

export async function reconcileDurableSession(stripe: Stripe, attempt: PaymentAttempt, cancel = false) {
  if (!attempt.sandbox || !attempt.checkoutSessionId?.startsWith("cs_test_")) return false;
  const load = () => stripe.checkout.sessions.retrieve(attempt.checkoutSessionId!, { expand: ["payment_intent"] });
  let session = await load();
  if (!matchesSession(session, attempt)) throw new Error("Checkout session mismatch");
  if (cancel && session.status === "open") {
    await stripe.checkout.sessions.expire(session.id, {}, { idempotencyKey: `daralhazm-expire/${attempt.id}` });
    session = await load();
  }
  if (!matchesSession(session, attempt)) throw new Error("Checkout session mismatch");
  const paidIntent = session.payment_intent;
  if (session.status === "complete" && session.payment_status === "paid" && paidIntent && typeof paidIntent !== "string") {
    const recorded = await recordDurablePayment(attempt.providerAccount, paidIntent);
    return !cancel && recorded;
  }
  if (session.status !== "expired" || session.payment_status !== "unpaid") return false;
  const intent = session.payment_intent;
  if (typeof intent === "string" || (intent && (intent.status !== "canceled" || intent.amount_received !== 0 ||
      intent.livemode !== false || intent.metadata.paymentAttemptId !== attempt.id))) return false;
  return releaseDurableOrder(attempt.orderId, { attemptId: attempt.id, terminal: cancel ? "CANCELLED" : "EXPIRED" });
}

export async function recordDurablePayment(accountId: string, intent: Stripe.PaymentIntent) {
  const { orderId, paymentAttemptId } = intent.metadata;
  if (!orderId || !paymentAttemptId || intent.livemode !== false || intent.currency !== "aed" ||
      intent.status !== "succeeded" || intent.amount_received !== intent.amount) return false;
  return prisma.$transaction(async tx => {
    await lockOrder(tx, orderId);
    const attempt = await tx.paymentAttempt.findUnique({ where: { id: paymentAttemptId } });
    if (!attempt || attempt.orderId !== orderId || !attempt.sandbox || attempt.providerAccount !== accountId ||
        attempt.expectedMinor !== intent.amount) return false;
    if (attempt.state === "PAID") return attempt.paymentIntentId === intent.id;
    if (!["CREATING", "OPEN", "UNCERTAIN"].includes(attempt.state)) throw Error("Payment for terminal reservation requires reconciliation");
    const order = await tx.order.findUnique({
      where: { id: orderId }, include: { items: { include: { inventoryReservation: true } } },
    });
    if (!order || order.paymentMethod !== "STRIPE" || order.paymentStatus !== "PENDING" || order.status !== "PENDING" ||
        toAedMinorUnits(order.totalAmount) !== intent.amount || !order.items.length ||
        order.items.some(item => !item.inventoryReservation || item.inventoryReservation.quantity !== item.quantity ||
          item.inventoryReservation.releasedAt || item.inventoryReservation.consumedAt)) throw Error("Payment reservation mismatch");
    const changed = await tx.inventoryReservation.updateMany({
      where: { orderItem: { orderId }, consumedAt: null, releasedAt: null }, data: { consumedAt: new Date() },
    });
    if (changed.count !== order.items.length) throw Error("Payment reservation changed");
    await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { state: "PAID", paymentIntentId: intent.id } });
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "PAID", status: "PROCESSING", stripePaymentId: intent.id } });
    await queueOrderEmail(tx, orderId, "paid");
    return true;
  });
}

export async function findSandboxAttempt(account: string, orderId: string, state?: Prisma.PaymentAttemptWhereInput["state"]) {
  return prisma.paymentAttempt.findFirst({ where: { orderId, providerAccount: account, sandbox: true, state }, orderBy: { generation: "desc" } });
}
