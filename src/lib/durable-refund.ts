import type Stripe from "stripe";
import type { PaymentAttempt, PaymentRefundState } from "@prisma/client";
import { prisma } from "@/src/lib/db";
import { lockOrder, queueOrderEmail } from "@/src/lib/durable-order";

const heldStates: PaymentRefundState[] = ["REQUESTED", "UNCERTAIN", "PENDING", "SUCCEEDED"];
const retryDelay = () => new Date(Date.now() + 60_000);

export async function requestDurableRefund(orderId: string, actor: string, requestKey: string, amountMinor: number) {
  return prisma.$transaction(async tx => {
    await lockOrder(tx, orderId);
    const existing = await tx.paymentRefund.findUnique({ where: { requestKey }, include: { attempt: true } });
    if (existing) return existing.attempt.orderId === orderId && existing.amountMinor === amountMinor ? existing : null;
    const attempt = await tx.paymentAttempt.findFirst({
      where: { orderId, sandbox: true, state: "PAID", paymentIntentId: { not: null }, order: { paymentStatus: "PAID" } },
    });
    if (!attempt) return null;
    const reserved = await tx.paymentRefund.aggregate({ where: { attemptId: attempt.id, state: { in: heldStates } }, _sum: { amountMinor: true } });
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 1 || (reserved._sum.amountMinor ?? 0) + amountMinor > attempt.expectedMinor) return null;
    return tx.paymentRefund.create({ data: { attemptId: attempt.id, requestKey, amountMinor, reasonCode: "requested_by_customer", operatorId: actor } });
  });
}

function refundState(status: string | null): PaymentRefundState {
  switch (status) {
    case "succeeded": return "SUCCEEDED";
    case "failed": return "FAILED";
    case "canceled": return "CANCELLED";
    default: return "PENDING";
  }
}

export async function recordProviderRefund(attempt: PaymentAttempt, refund: Stripe.Refund) {
  const intentId = typeof refund.payment_intent === "string" ? refund.payment_intent : refund.payment_intent?.id;
  if (!attempt.sandbox || attempt.state !== "PAID" || !attempt.paymentIntentId || intentId !== attempt.paymentIntentId ||
      refund.currency !== "aed" || !Number.isSafeInteger(refund.amount) || refund.amount < 1 ||
      refund.amount > attempt.expectedMinor) throw Error("Refund does not match paid attempt");
  return prisma.$transaction(async tx => {
    await lockOrder(tx, attempt.orderId);
    const existing = await tx.paymentRefund.findUnique({ where: { providerRefundId: refund.id } });
    const requested = existing ?? (refund.metadata?.refundRequestId
      ? await tx.paymentRefund.findUnique({ where: { id: refund.metadata.refundRequestId } })
      : null);
    if (requested && (requested.attemptId !== attempt.id || requested.amountMinor !== refund.amount ||
        (requested.providerRefundId && requested.providerRefundId !== refund.id))) throw Error("Refund identity mismatch");
    const incoming = refundState(refund.status);
    const terminal = requested && ["SUCCEEDED", "FAILED", "CANCELLED"].includes(requested.state);
    const row = requested ? await tx.paymentRefund.update({
      where: { id: requested.id }, data: { providerRefundId: refund.id, state: terminal ? requested.state : incoming, nextReconcileAt: retryDelay() },
    }) : await tx.paymentRefund.create({
      data: { attemptId: attempt.id, providerRefundId: refund.id, requestKey: `provider/${refund.id}`,
        amountMinor: refund.amount, reasonCode: "provider_reconciled", state: incoming, nextReconcileAt: retryDelay() },
    });
    if (row.state === "SUCCEEDED") {
      const sum = await tx.paymentRefund.aggregate({ where: { attemptId: attempt.id, state: "SUCCEEDED" }, _sum: { amountMinor: true } });
      if ((sum._sum.amountMinor ?? 0) > attempt.expectedMinor) throw Error("Refunds exceed captured amount");
      if (sum._sum.amountMinor === attempt.expectedMinor) {
        await tx.order.updateMany({
          where: { id: attempt.orderId, stripePaymentId: intentId, paymentStatus: "PAID" }, data: { paymentStatus: "REFUNDED" },
        });
      }
      await queueOrderEmail(tx, attempt.orderId, "refunded", "en", row.id);
    }
    return row;
  });
}

export async function reconcileDurableRefunds(stripe: Stripe, attempt: PaymentAttempt) {
  if (!attempt.paymentIntentId) return 0;
  let total = 0;
  for await (const refund of stripe.refunds.list({ payment_intent: attempt.paymentIntentId, limit: 100 })) {
    const row = await recordProviderRefund(attempt, refund);
    if (row.state === "SUCCEEDED") total += row.amountMinor;
  }
  return total;
}

export async function processRefundRequests(stripe: Stripe, accountId: string, canSubmit: boolean) {
  const due = await prisma.paymentRefund.findMany({
    where: { state: { in: ["REQUESTED", "UNCERTAIN", "PENDING"] }, nextReconcileAt: { lte: new Date() },
      attempt: { providerAccount: accountId, sandbox: true, state: "PAID" } },
    include: { attempt: true }, orderBy: { nextReconcileAt: "asc" }, take: 10,
  });
  for (const row of due) {
    const claimed = await prisma.paymentRefund.updateMany({
      where: { id: row.id, state: row.state, nextReconcileAt: row.nextReconcileAt },
      data: { nextReconcileAt: retryDelay() },
    });
    if (!claimed.count || !row.attempt.paymentIntentId) continue;
    if (row.providerRefundId) {
      await recordProviderRefund(row.attempt, await stripe.refunds.retrieve(row.providerRefundId));
      continue;
    }
    await reconcileDurableRefunds(stripe, row.attempt);
    const current = await prisma.paymentRefund.findUnique({ where: { id: row.id } });
    if (!current || current.providerRefundId || !canSubmit || Date.now() - current.createdAt.getTime() >= 20 * 3600_000) continue;
    const marker = await prisma.paymentRefund.updateMany({
      where: { id: row.id, providerRefundId: null, state: { in: ["REQUESTED", "UNCERTAIN"] } }, data: { state: "UNCERTAIN" },
    });
    if (!marker.count) continue;
    const refund = await stripe.refunds.create({
      payment_intent: row.attempt.paymentIntentId, amount: row.amountMinor,
      reason: "requested_by_customer", metadata: { refundRequestId: row.id },
    }, { idempotencyKey: `daralhazm-refund/${row.id}` });
    await recordProviderRefund(row.attempt, refund);
  }
  return due.length;
}
