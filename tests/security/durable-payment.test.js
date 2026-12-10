import { prisma } from "@/src/lib/db";
import { releaseDurableOrder, recordDurableCod } from "@/src/lib/durable-order";
import { openDurableCheckout, recordDurablePayment, reconcileDurableSession } from "@/src/lib/durable-stripe";
import { recordProviderRefund, requestDurableRefund } from "@/src/lib/durable-refund";
import { decryptOrderEmail, encryptOrderEmail, outboxMayRetry, processOrderEmails } from "@/src/lib/order-email-jobs";
import { isEmailConfigured, sendMail } from "@/src/lib/email-transport";
import { POST as worker } from "@/src/app/api/internal/payment-lifecycle/route";

jest.mock("@/src/lib/db", () => ({
  prisma: { $transaction: jest.fn(), emailOutbox: { findMany: jest.fn(), updateMany: jest.fn() },
    paymentAttempt: { updateMany: jest.fn() } },
}));
jest.mock("@/src/lib/catalog-cache", () => ({ invalidateProducts: jest.fn() }));
jest.mock("@/src/lib/email-transport", () => ({ isEmailConfigured: jest.fn(), sendMail: jest.fn() }));
jest.mock("@/src/lib/stripe", () => ({ getStripe: jest.fn() }));

const fixtureIntent = {
  id: "pi_fixture", livemode: false, currency: "aed", amount: 15675, amount_received: 15675,
  status: "succeeded", metadata: { orderId: "order-1", paymentAttemptId: "attempt-1" },
};
const fixtureAttempt = { id: "attempt-1", orderId: "order-1", providerAccount: "acct_fixture", sandbox: true,
  expectedMinor: 15675, state: "PAID", paymentIntentId: fixtureIntent.id };
const tx = {
  $queryRaw: jest.fn(),
  order: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  paymentAttempt: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn(), create: jest.fn() },
  inventoryReservation: { updateMany: jest.fn() },
  product: { update: jest.fn() },
  paymentRefund: { findUnique: jest.fn(), aggregate: jest.fn(), create: jest.fn(), update: jest.fn() },
  codCollection: { findUnique: jest.fn(), create: jest.fn() },
  emailOutbox: { upsert: jest.fn() },
};
const fixtureOrder = {
  id: "order-1", paymentMethod: "STRIPE", totalAmount: 156.75, paymentStatus: "PENDING", status: "PENDING",
  paymentAttempts: [], items: [{ id: "line-1", productId: "perfume", quantity: 1,
    inventoryReservation: { quantity: 1, expiresAt: new Date(Date.now() - 1000), releasedAt: null, consumedAt: null } }],
};
beforeEach(() => {
  jest.resetAllMocks();
  // Model the PostgreSQL order row lock by serializing transaction callbacks.
  let turn = Promise.resolve();
  prisma.$transaction.mockImplementation(fn => {
    const next = turn.then(() => fn(tx));
    turn = next.catch(() => {});
    return next;
  });
  tx.order.findUnique.mockResolvedValue(fixtureOrder);
  tx.inventoryReservation.updateMany.mockResolvedValue({ count: 1 });
});

test("concurrent abandoned recovery releases stock once and never reopens the order", async () => {
  tx.order.findUnique.mockResolvedValueOnce(fixtureOrder).mockResolvedValueOnce({ ...fixtureOrder, status: "CANCELLED", paymentStatus: "FAILED" });
  await expect(Promise.all([releaseDurableOrder("order-1"), releaseDurableOrder("order-1")])).resolves.toEqual([true, false]);
  expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
  expect(tx.product.update).toHaveBeenCalledWith({ where: { id: "perfume" }, data: { quantity: { increment: 1 } } });
  expect(tx.product.update).toHaveBeenCalledTimes(1);
  expect(tx.emailOutbox.upsert).toHaveBeenCalledTimes(1);
});

test("an uncertain provider attempt prevents automatic stock release", async () => {
  tx.order.findUnique.mockResolvedValue({ ...fixtureOrder, paymentAttempts: [{ state: "UNCERTAIN" }] });
  await expect(releaseDurableOrder("order-1")).resolves.toBe(false);
  expect(tx.product.update).not.toHaveBeenCalled();
});

test("checkout records its attempt before Stripe and reuses the same provider request after a timeout", async () => {
  const expiry = Math.floor(Date.now() / 1000) + 7200;
  const attempt = { ...fixtureAttempt, state: "CREATING", checkoutSessionId: null,
    expiresAt: new Date(expiry * 1000), idempotencyKey: "fixture-checkout" };
  tx.paymentAttempt.create.mockResolvedValue(attempt);
  tx.order.findUnique.mockResolvedValueOnce(fixtureOrder).mockResolvedValueOnce({ ...fixtureOrder, paymentAttempts: [attempt] });
  prisma.paymentAttempt.updateMany.mockResolvedValue({ count: 1 });
  const session = { id: "cs_test_fixture", url: "https://checkout.stripe.com/fixture", livemode: false, mode: "payment",
    status: "open", metadata: { orderId: attempt.orderId, paymentAttemptId: attempt.id }, amount_total: 15675,
    currency: "aed", expires_at: expiry };
  const create = jest.fn().mockRejectedValueOnce(Error("timeout")).mockResolvedValueOnce(session);
  const stripe = { accounts: { retrieve: async () => ({ id: "acct_fixture" }) }, checkout: { sessions: { create } } };
  const params = { expires_at: expiry, line_items: [{ price_data: { unit_amount: 15675 } }] };
  await expect(openDurableCheckout(stripe, "order-1", params)).rejects.toThrow("timeout");
  await expect(openDurableCheckout(stripe, "order-1", params)).resolves.toEqual(session);
  expect(tx.paymentAttempt.create).toHaveBeenCalledTimes(1);
  expect(tx.paymentAttempt.create.mock.invocationCallOrder[0]).toBeLessThan(create.mock.invocationCallOrder[0]);
  expect(create.mock.calls[0]).toEqual(create.mock.calls[1]);
});

test("Stripe cancellation verifies a terminal provider session before restoring a reservation", async () => {
  const expiresAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  const attempt = { ...fixtureAttempt, state: "OPEN", checkoutSessionId: "cs_test_fixture", expiresAt };
  const session = { id: attempt.checkoutSessionId, livemode: false, mode: "payment", payment_status: "unpaid",
    metadata: { orderId: attempt.orderId, paymentAttemptId: attempt.id }, amount_total: 15675, currency: "aed",
    expires_at: expiresAt.getTime() / 1000, payment_intent: null };
  const retrieve = jest.fn().mockResolvedValueOnce({ ...session, status: "open" }).mockResolvedValueOnce({ ...session, status: "expired" });
  const expire = jest.fn();
  tx.paymentAttempt.updateMany.mockResolvedValue({ count: 1 });
  await expect(reconcileDurableSession({ checkout: { sessions: { retrieve, expire } } }, attempt, true)).resolves.toBe(true);
  expect(expire).toHaveBeenCalledWith("cs_test_fixture", {}, { idempotencyKey: "daralhazm-expire/attempt-1" });
  expect(tx.product.update).toHaveBeenCalledTimes(1);
});

test("concurrent payment events consume once and never decrement product stock again", async () => {
  tx.paymentAttempt.findUnique.mockResolvedValueOnce({ ...fixtureAttempt, state: "OPEN", paymentIntentId: null })
    .mockResolvedValueOnce(fixtureAttempt);
  await expect(Promise.all([
    recordDurablePayment("acct_fixture", fixtureIntent), recordDurablePayment("acct_fixture", fixtureIntent),
  ])).resolves.toEqual([true, true]);
  expect(tx.inventoryReservation.updateMany).toHaveBeenCalledTimes(1);
  expect(tx.product.update).not.toHaveBeenCalled();
  expect(tx.emailOutbox.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { logicalEventKey: "paid/order-1" } }));
});

test("late payment for a released reservation remains a reconciliation exception", async () => {
  tx.paymentAttempt.findUnique.mockResolvedValue({ ...fixtureAttempt, state: "EXPIRED" });
  await expect(recordDurablePayment("acct_fixture", fixtureIntent)).rejects.toThrow("terminal reservation");
  expect(tx.order.update).not.toHaveBeenCalled();
});

test("concurrent refund requests cannot reserve more than the captured amount", async () => {
  tx.paymentAttempt.findFirst.mockResolvedValue(fixtureAttempt);
  tx.paymentRefund.aggregate.mockResolvedValueOnce({ _sum: { amountMinor: 0 } }).mockResolvedValueOnce({ _sum: { amountMinor: 10000 } });
  tx.paymentRefund.create.mockResolvedValue({ id: "refund-1" });
  await expect(Promise.all([
    requestDurableRefund("order-1", "admin-1", "request-1", 10000),
    requestDurableRefund("order-1", "admin-1", "request-2", 10000),
  ])).resolves.toEqual([{ id: "refund-1" }, null]);
  expect(tx.paymentRefund.create).toHaveBeenCalledTimes(1);
});

test("partial refund leaves the order paid and the final succeeded refund changes only payment status", async () => {
  tx.paymentRefund.create.mockResolvedValueOnce({ id: "partial", state: "SUCCEEDED" }).mockResolvedValueOnce({ id: "rest", state: "SUCCEEDED" });
  tx.paymentRefund.aggregate.mockResolvedValueOnce({ _sum: { amountMinor: 5675 } }).mockResolvedValueOnce({ _sum: { amountMinor: 15675 } });
  const refund = { id: "re_fixture", currency: "aed", payment_intent: fixtureIntent.id, amount: 5675, status: "succeeded" };
  await recordProviderRefund(fixtureAttempt, refund);
  expect(tx.order.updateMany).not.toHaveBeenCalled();
  await recordProviderRefund(fixtureAttempt, { ...refund, id: "re_fixture_final", amount: 10000 });
  expect(tx.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { paymentStatus: "REFUNDED" } }));
  expect(tx.product.update).not.toHaveBeenCalled();
});

test("COD discrepancies are durable and never mark a delivered order paid", async () => {
  tx.order.findUnique.mockResolvedValue({ ...fixtureOrder, paymentMethod: "COD", status: "DELIVERED" });
  await expect(recordDurableCod("order-1", "admin", "request-1", 15000, "courier-1")).resolves.toBe("DISCREPANCY");
  expect(tx.codCollection.create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ state: "DISCREPANCY", courierReference: "courier-1", operatorId: "admin" }),
  }));
  expect(tx.order.update).not.toHaveBeenCalled();
});

test("outbox encryption authenticates the job identity and stops retries before provider key expiry", () => {
  const key = Buffer.alloc(32, 42);
  const message = { to: "fixture@example.test", subject: "Fixture", html: "<p>Fixture</p>", text: "Fixture" };
  const encrypted = encryptOrderEmail(key, message, "paid/order-1");
  expect(decryptOrderEmail(key, encrypted, "paid/order-1")).toEqual(message);
  expect(() => decryptOrderEmail(key, encrypted, "paid/order-2")).toThrow();
  expect(outboxMayRetry(new Date(0), 2, 20 * 3600_000)).toBe(false);
  expect(outboxMayRetry(new Date(0), 8, 1000)).toBe(false);
});

test("outbox retries with identical encrypted snapshot and provider key, then saves acceptance", async () => {
  const env = process.env;
  const key = Buffer.alloc(32, 42);
  process.env = { ...env, STRIPE_LIFECYCLE_EMAIL_ENABLED: "true", PAYMENT_OUTBOX_ENCRYPTION_KEY: key.toString("hex") };
  const message = { to: "fixture@example.test", subject: "Fixture", html: "<p>Fixture</p>", text: "Fixture" };
  const job = { id: "job-1", logicalEventKey: "paid/order-1", createdAt: new Date(), attempts: 0,
    encryptedSnapshot: encryptOrderEmail(key, message, "paid/order-1") };
  isEmailConfigured.mockReturnValue(true);
  sendMail.mockRejectedValueOnce(Error("temporarily unavailable")).mockResolvedValueOnce({ data: { id: "accepted-1" } });
  prisma.emailOutbox.updateMany.mockResolvedValue({ count: 1 });
  prisma.emailOutbox.findMany.mockResolvedValueOnce([job]).mockResolvedValueOnce([{ ...job, attempts: 1 }]);
  try {
    expect(await processOrderEmails()).toMatchObject({ accepted: 0 });
    expect(await processOrderEmails()).toMatchObject({ accepted: 1 });
    expect(sendMail.mock.calls).toEqual([[message, "payment-outbox/job-1"], [message, "payment-outbox/job-1"]]);
    expect(prisma.emailOutbox.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ state: "COMPLETED", providerMessageId: "accepted-1", encryptedSnapshot: null }),
    }));
  } finally {
    process.env = env;
  }
});

test("the worker endpoint stays unavailable with the lifecycle switch off", async () => {
  const request = new Request("http://127.0.0.1:3487/api/internal/payment-lifecycle", { method: "POST", body: "{}" });
  expect((await worker(request)).status).toBe(503);
  expect(prisma.emailOutbox.findMany).not.toHaveBeenCalled();
});

test("fixture delivery accepts only scoped synthetic orders without calling the real provider", async () => {
  const env = process.env;
  const key = Buffer.alloc(32, 7);
  const id = "a".repeat(32);
  const job = { id: "fixture-job", orderId: id, logicalEventKey: "paid/fixture", attempts: 0, createdAt: new Date(),
    encryptedSnapshot: encryptOrderEmail(key, { to: "fixture@example.test", subject: "Test", html: "<p>Test</p>", text: "Test" }, "paid/fixture") };
  process.env = { ...env, STRIPE_LIFECYCLE_EMAIL_ENABLED: "false", PAYMENT_OUTBOX_ENCRYPTION_KEY: key.toString("hex") };
  prisma.emailOutbox.findMany.mockResolvedValue([job]);
  prisma.emailOutbox.updateMany.mockResolvedValue({ count: 1 });
  try {
    await expect(processOrderEmails(["invalid"])).rejects.toThrow();
    await expect(processOrderEmails([id])).resolves.toMatchObject({ mockDelivery: true, accepted: 1 });
    expect(prisma.emailOutbox.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({
      orderId: { in: [id] }, order: { specialInstructions: "DEPLOY-15H synthetic lifecycle fixture" },
    }) }));
    expect(sendMail).not.toHaveBeenCalled();
    expect(prisma.emailOutbox.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ state: "COMPLETED", providerMessageId: "mock-deploy15h/fixture-job" }),
    }));
  } finally {
    process.env = env;
  }
});
