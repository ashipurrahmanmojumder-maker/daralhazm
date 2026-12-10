import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import type { PaymentEvent } from "@prisma/client";
import { prisma } from "@/src/lib/db";
import { recordDurablePayment, reconcileDurableSession } from "@/src/lib/durable-stripe";
import { processRefundRequests, recordProviderRefund } from "@/src/lib/durable-refund";
import { releaseDurableOrder } from "@/src/lib/durable-order";

const eventTypes = new Set([
  "payment_intent.succeeded", "payment_intent.payment_failed", "payment_intent.canceled",
  "checkout.session.expired", "refund.created", "refund.updated", "refund.failed",
]);
const pendingJobs = (now: Date) => ({
  OR: [{ state: "PENDING" as const, nextAttemptAt: { lte: now } }, { state: "RUNNING" as const, leaseUntil: { lte: now } }],
});
export const retryJobAt = (attempts: number) => new Date(Date.now() + Math.min(3600, 2 ** Math.min(attempts, 10) * 30) * 1000);

export async function enqueuePaymentEvent(stripe: Stripe, event: Stripe.Event) {
  if (!eventTypes.has(event.type) || event.account || event.livemode !== false) return;
  const object = event.data.object;
  if (!("id" in object) || typeof object.id !== "string") throw Error("Invalid Stripe event object");
  let attemptId = "metadata" in object ? object.metadata?.paymentAttemptId : undefined;
  if (event.type.startsWith("refund.") && "payment_intent" in object && typeof object.payment_intent === "string") {
    const intent = await stripe.paymentIntents.retrieve(object.payment_intent);
    if (intent.livemode !== false) return;
    attemptId = intent.metadata.paymentAttemptId;
  }
  if (!attemptId) return;
  const account = await stripe.accounts.retrieve();
  const attempt = await prisma.paymentAttempt.findFirst({
    where: { id: attemptId, providerAccount: account.id, sandbox: true }, select: { id: true },
  });
  if (!attempt) return;
  const key = { providerAccount: account.id, sandbox: true, providerEventId: event.id };
  await prisma.paymentEvent.upsert({
    where: { providerAccount_sandbox_providerEventId: key }, update: {},
    create: { ...key, attemptId: attempt.id, eventType: event.type, objectId: object.id },
  });
}

async function reconcileEvent(stripe: Stripe, event: PaymentEvent) {
  if (event.eventType === "payment_intent.succeeded") {
    const intent = await stripe.paymentIntents.retrieve(event.objectId);
    if (intent.metadata.paymentAttemptId && !await recordDurablePayment(event.providerAccount, intent)) {
      throw Error("Payment requires reconciliation");
    }
    return intent.metadata.paymentAttemptId || undefined;
  }
  if (event.eventType === "checkout.session.expired") {
    const session = await stripe.checkout.sessions.retrieve(event.objectId);
    const id = session.metadata?.paymentAttemptId;
    if (!id) return;
    let attempt = await prisma.paymentAttempt.findFirst({ where: { id, providerAccount: event.providerAccount, sandbox: true } });
    if (!attempt || attempt.orderId !== session.metadata?.orderId) throw Error("Unknown checkout attempt");
    if (["EXPIRED", "CANCELLED", "PAID"].includes(attempt.state)) return id;
    if (!attempt.checkoutSessionId && session.livemode === false && session.id.startsWith("cs_test_") &&
        session.status === "expired" && session.mode === "payment" && session.payment_status === "unpaid" &&
        session.amount_total === attempt.expectedMinor && session.currency === "aed" &&
        session.expires_at === Math.floor(attempt.expiresAt.getTime() / 1000)) {
      await prisma.paymentAttempt.updateMany({
        where: { id, checkoutSessionId: null, state: { in: ["CREATING", "UNCERTAIN"] } },
        data: { checkoutSessionId: session.id },
      });
      attempt = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id } });
    }
    if (attempt.checkoutSessionId !== session.id || !await reconcileDurableSession(stripe, attempt)) throw Error("Expiry requires reconciliation");
    return id;
  }
  if (event.eventType.startsWith("refund.")) {
    const refund = await stripe.refunds.retrieve(event.objectId);
    const id = typeof refund.payment_intent === "string" ? refund.payment_intent : refund.payment_intent?.id;
    if (!id) return;
    const intent = await stripe.paymentIntents.retrieve(id);
    const attemptId = intent.metadata.paymentAttemptId;
    if (!attemptId) return;
    if (!await recordDurablePayment(event.providerAccount, intent)) throw Error("Refund awaits matching payment");
    const attempt = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    await recordProviderRefund(attempt, refund);
    return attempt.id;
  }
  // Terminal intent events are retained for audit. Checkout may still be payable after a decline.
}

export async function processPaymentJobs(stripe: Stripe, submitRefunds = false) {
  const account = await stripe.accounts.retrieve();
  const now = new Date();
  const candidates = await prisma.paymentEvent.findMany({
    where: { providerAccount: account.id, sandbox: true, ...pendingJobs(now) }, orderBy: { nextAttemptAt: "asc" }, take: 20,
  });
  for (const job of candidates) {
    const leaseToken = randomUUID();
    const guard = { id: job.id, leaseToken };
    const claimed = await prisma.paymentEvent.updateMany({
      where: { id: job.id, attempts: job.attempts, ...pendingJobs(now) },
      data: { state: "RUNNING", leaseToken, leaseUntil: new Date(Date.now() + 120_000), attempts: { increment: 1 } },
    });
    if (!claimed.count) continue;
    try {
      const attemptId = await reconcileEvent(stripe, job);
      await prisma.paymentEvent.updateMany({
        where: guard, data: { state: "COMPLETED", processedAt: new Date(), attemptId, leaseToken: null, leaseUntil: null },
      });
    } catch {
      await prisma.paymentEvent.updateMany({
        where: guard, data: { state: job.attempts >= 7 ? "DEAD" : "PENDING", nextAttemptAt: retryJobAt(job.attempts), leaseToken: null, leaseUntil: null },
      });
    }
  }
  const abandoned = await prisma.order.findMany({
    where: { status: "PENDING", paymentStatus: "PENDING", paymentMethod: "STRIPE", paymentAttempts: { none: {} },
      items: { some: { inventoryReservation: { expiresAt: { lte: now }, releasedAt: null, consumedAt: null } } } },
    select: { id: true }, take: 20,
  });
  for (const order of abandoned) await releaseDurableOrder(order.id);
  const expired = await prisma.paymentAttempt.findMany({
    where: { providerAccount: account.id, sandbox: true, state: { in: ["CREATING", "OPEN", "UNCERTAIN"] },
      expiresAt: { lte: now }, nextReconcileAt: { lte: now } },
    orderBy: { nextReconcileAt: "asc" }, take: 20,
  });
  for (const attempt of expired) {
    const claimed = await prisma.paymentAttempt.updateMany({
      where: { id: attempt.id, state: attempt.state, nextReconcileAt: attempt.nextReconcileAt },
      data: { nextReconcileAt: new Date(Date.now() + 300_000) },
    });
    if (!claimed.count) continue;
    if (attempt.checkoutSessionId) {
      try {
        await reconcileDurableSession(stripe, attempt);
      } catch {
        // Keep the reservation and retry from Stripe's current state.
      }
    } else {
      await prisma.paymentAttempt.updateMany({
        where: { id: attempt.id, state: "CREATING", checkoutSessionId: null }, data: { state: "UNCERTAIN" },
      });
    }
  }
  return { eventsExamined: candidates.length, abandonedExamined: abandoned.length,
    attemptsExamined: expired.length, refundsExamined: await processRefundRequests(stripe, account.id, submitRefunds) };
}
