import { prisma } from "@/src/lib/db";
import { verifyCsrf } from "@/src/lib/csrf";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { POST as adminAction } from "@/src/app/api/admin/order-lifecycle/route";
import { checkoutExpiry, fulfillmentFilter, paymentLifecycleEnabled, recordCodCollection, releaseOrderReservation } from "@/src/lib/order-lifecycle";
import { reconcileExpiredCheckout, reconcileStripeRefund } from "@/src/lib/stripe-reconciliation";
import { POST as webhook } from "@/src/app/api/webhook/route";
import { getStripe, getStripeWebhookSecret } from "@/src/lib/stripe";
import { sendOrderConfirmationEmail } from "@/src/lib/email";

jest.mock("@/src/lib/db", () => ({
  prisma: { $transaction: jest.fn(), order: { findUnique: jest.fn(), updateMany: jest.fn() }, paymentEvent: { upsert: jest.fn() },
    paymentAttempt: { findFirst: jest.fn() } },
}));
jest.mock("@/src/lib/catalog-cache", () => ({ invalidateProducts: jest.fn() }));
jest.mock("@/src/lib/csrf", () => ({ verifyCsrf: jest.fn() }));
jest.mock("@/src/lib/session", () => ({ getSessionUserId: jest.fn() }));
jest.mock("@/src/lib/isAdmin", () => ({ isAdmin: jest.fn() }));
jest.mock("@/src/lib/ratelimit", () => ({ rateLimit: jest.fn().mockResolvedValue(true) }));
jest.mock("@/src/lib/stripe", () => ({ getStripe: jest.fn(), getStripeWebhookSecret: jest.fn() }));
jest.mock("@/src/lib/email", () => ({ sendOrderConfirmationEmail: jest.fn() }));

const order = {
  id: "order-synthetic", totalAmount: 156.75, paymentMethod: "STRIPE",
  createdAt: new Date(Date.now() - 90_000_000), status: "PENDING", paymentStatus: "PENDING", stripePaymentId: null,
};
const intent = {
  id: "pi_fixture", metadata: { orderId: order.id, reservationVersion: "daralhazm-v1" }, status: "succeeded",
  amount: 15675, amount_received: 15675, currency: "aed", livemode: false,
};
const expiry = {
  status: "expired", payment_status: "unpaid", livemode: false, mode: "payment",
  metadata: intent.metadata, payment_intent: null, currency: "aed", amount_total: 15675,
  expires_at: checkoutExpiry(order.createdAt),
};
const stripe = {
  checkout: { sessions: { retrieve: jest.fn() } },
  paymentIntents: { retrieve: jest.fn() },
  refunds: { list: jest.fn() },
  webhooks: { constructEvent: jest.fn() },
};
const tx = {
  order: { updateMany: jest.fn() },
  orderItem: { findMany: jest.fn() },
  product: { update: jest.fn() },
};
beforeEach(() => {
  jest.resetAllMocks();
  prisma.$transaction.mockImplementation(fn => fn(tx));
  prisma.order.findUnique.mockResolvedValue(order);
  tx.order.updateMany.mockResolvedValue({ count: 1 });
  tx.orderItem.findMany.mockResolvedValue([{ productId: "perfume", quantity: 2 }]);
  stripe.checkout.sessions.retrieve.mockResolvedValue(expiry);
  stripe.paymentIntents.retrieve.mockResolvedValue(intent);
});

test("expiry releases only the conditional transition winner and increments its exact quantity", async () => {
  tx.order.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
  await expect(reconcileExpiredCheckout(stripe, "cs_test_fixture", order.id)).resolves.toBe(true);
  await expect(reconcileExpiredCheckout(stripe, "cs_test_fixture", order.id)).resolves.toBe(false);
  expect(tx.product.update).toHaveBeenCalledTimes(1);
  expect(tx.product.update).toHaveBeenCalledWith({ where: { id: "perfume" }, data: { quantity: { increment: 2 } } });
  expect(tx.order.updateMany).toHaveBeenCalledWith({
    where: { id: order.id, status: "PENDING", paymentMethod: "STRIPE", stripePaymentId: null, paymentStatus: "PENDING" },
    data: { status: "CANCELLED", paymentStatus: "FAILED" },
  });
});

test.each([
  { status: "open" },
  { payment_status: "paid" },
  { metadata: { orderId: "unrelated" } },
  { metadata: { orderId: order.id } },
  { amount_total: 1 },
  { livemode: true },
])("refuses mismatched expired provider state %j", async override => {
  stripe.checkout.sessions.retrieve.mockResolvedValueOnce({ ...expiry, ...override });
  await expect(reconcileExpiredCheckout(stripe, "cs_test_fixture", order.id)).resolves.toBe(false);
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test("provider processing is retryable and prevents stock release", async () => {
  stripe.checkout.sessions.retrieve.mockResolvedValueOnce({
    ...expiry, payment_intent: { ...intent, amount_received: 0, status: "processing" },
  });
  await expect(reconcileExpiredCheckout(stripe, "cs_test_fixture", order.id)).rejects.toThrow("has not been canceled");
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test("duplicate cash cancellation cannot restore stock twice", async () => {
  tx.order.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
  const reservation = { id: order.id, paymentMethod: "COD", status: "PROCESSING" };
  await expect(releaseOrderReservation(reservation)).resolves.toBe(true);
  await expect(releaseOrderReservation(reservation)).resolves.toBe(false);
  expect(tx.product.update).toHaveBeenCalledTimes(1);
});

test("refund reconciliation ignores pending and failed refunds, then persists a full refund only", async () => {
  prisma.order.findUnique.mockResolvedValue({ ...order, paymentStatus: "PAID", status: "PROCESSING", stripePaymentId: intent.id });
  stripe.refunds.list.mockReturnValueOnce([
    { status: "succeeded", currency: "aed", amount: 5000 },
    { status: "pending", currency: "aed", amount: 10675 },
    { status: "failed", currency: "aed", amount: 10675 },
  ]);
  await expect(reconcileStripeRefund(stripe, intent.id, order.id)).resolves.toEqual({ refundedMinor: 5000, state: "partial" });
  expect(prisma.order.updateMany).not.toHaveBeenCalled();
  stripe.refunds.list.mockReturnValueOnce([{ status: "succeeded", currency: "aed", amount: 15675 }]);
  await expect(reconcileStripeRefund(stripe, intent.id, order.id)).resolves.toEqual({ refundedMinor: 15675, state: "full" });
  expect(prisma.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    data: { paymentStatus: "REFUNDED", stripePaymentId: intent.id },
  }));
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test("a full refund arriving before payment success claims pending state only for a marked intent", async () => {
  stripe.refunds.list.mockReturnValue([{ status: "succeeded", currency: "aed", amount: 15675 }]);
  await reconcileStripeRefund(stripe, intent.id, order.id);
  expect(prisma.order.updateMany.mock.calls[0][0].where.OR).toContainEqual({
    stripePaymentId: null, paymentStatus: "PENDING", status: "PENDING",
  });
  stripe.paymentIntents.retrieve.mockResolvedValueOnce({ ...intent, metadata: { orderId: order.id } });
  await expect(reconcileStripeRefund(stripe, intent.id, order.id)).resolves.toBeNull();
  expect(prisma.order.updateMany).toHaveBeenCalledTimes(1);
});

test("COD collection requires delivered status and exact AED amount and uses a conditional transition", async () => {
  prisma.order.findUnique.mockResolvedValue({ ...order, paymentMethod: "COD", status: "DELIVERED" });
  prisma.order.updateMany.mockResolvedValue({ count: 1 });
  await expect(recordCodCollection(order.id, 15674)).resolves.toBe(false);
  await expect(recordCodCollection(order.id, 15675)).resolves.toBe(true);
  expect(prisma.order.updateMany).toHaveBeenCalledTimes(1);
  expect(prisma.order.updateMany).toHaveBeenCalledWith({
    where: { id: order.id, paymentMethod: "COD", status: "DELIVERED", paymentStatus: "PENDING", totalAmount: 156.75 },
    data: { paymentStatus: "PAID" },
  });
});

test("fulfillment transitions are forward-only and require paid Stripe orders", () => {
  expect(fulfillmentFilter("PENDING")).toBeNull();
  expect(fulfillmentFilter("CANCELLED")).toBeNull();
  expect(fulfillmentFilter("SHIPPED")).toMatchObject({
    status: "PROCESSING", OR: expect.arrayContaining([{ paymentMethod: "STRIPE", paymentStatus: "PAID" }]),
  });
  expect(fulfillmentFilter("DELIVERED").status).toBe("SHIPPED");
});

test("reconciliation actions reject missing CSRF, anonymous access and customer accounts", async () => {
  const request = () => new Request("http://localhost/api/admin/order-lifecycle", { method: "POST", body: "{}" });
  verifyCsrf.mockResolvedValueOnce(false).mockResolvedValue(true);
  getSessionUserId.mockResolvedValueOnce(null).mockResolvedValue("customer");
  isAdmin.mockResolvedValue({ role: "USER" });
  expect((await adminAction(request())).status).toBe(403);
  expect((await adminAction(request())).status).toBe(401);
  expect((await adminAction(request())).status).toBe(403);
  expect(prisma.order.findUnique).not.toHaveBeenCalled();
});

test("the lifecycle switch is closed outside guarded development", () => {
  expect(paymentLifecycleEnabled()).toBe(false);
});

test("an abandoned order without a verified sandbox session keeps its inventory reserved", async () => {
  await expect(reconcileExpiredCheckout(stripe, "", order.id)).resolves.toBe(false);
  expect(prisma.$transaction).not.toHaveBeenCalled();
  expect(stripe.checkout.sessions.retrieve).not.toHaveBeenCalled();
});

test("a stock restore failure propagates from the transaction and skips cache invalidation", async () => {
  const { invalidateProducts } = await import("@/src/lib/catalog-cache");
  tx.product.update.mockRejectedValueOnce(new Error("stock write failed"));
  await expect(reconcileExpiredCheckout(stripe, "cs_test_fixture", order.id)).rejects.toThrow("stock write failed");
  expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  expect(invalidateProducts).not.toHaveBeenCalled();
});

test("signed events are durably enqueued before order changes and retries reuse the provider key", async () => {
  const env = process.env;
  process.env = {
    ...env, NODE_ENV: "development", VERCEL: "", VERCEL_ENV: "", STRIPE_LIFECYCLE_TEST_ENABLED: "true",
    DATABASE_URL: "postgresql://fixture:fixture@ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech/neondb?sslmode=require",
  };
  stripe.accounts = { retrieve: jest.fn().mockResolvedValue({ id: "acct_fixture" }) };
  prisma.paymentAttempt.findFirst.mockResolvedValue({ id: "attempt-fixture" });
  getStripe.mockReturnValue(stripe);
  getStripeWebhookSecret.mockReturnValue("fixture");
  stripe.webhooks.constructEvent.mockReturnValue({
    id: "evt_fixture", type: "payment_intent.succeeded",
    data: { object: { ...intent, metadata: { ...intent.metadata, paymentAttemptId: "attempt-fixture" } } }, livemode: false,
  });
  const request = () => new Request("http://localhost/api/webhook", {
    method: "POST", headers: { "stripe-signature": "fixture" }, body: "{}",
  });
  try {
    expect((await webhook(request())).status).toBe(200);
    expect((await webhook(request())).status).toBe(200);
    expect(prisma.paymentEvent.upsert).toHaveBeenCalledTimes(2);
    expect(prisma.paymentEvent.upsert.mock.calls[0]).toEqual(prisma.paymentEvent.upsert.mock.calls[1]);
    expect(prisma.paymentEvent.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { providerAccount_sandbox_providerEventId: { providerAccount: "acct_fixture", sandbox: true, providerEventId: "evt_fixture" } },
    }));
    expect(prisma.order.updateMany).not.toHaveBeenCalled();
    expect(sendOrderConfirmationEmail).not.toHaveBeenCalled();
  } finally {
    process.env = env;
  }
});
