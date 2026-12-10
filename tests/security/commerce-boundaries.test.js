import { prisma } from "@/src/lib/db";
import { verifyCsrf } from "@/src/lib/csrf";
import { isAdmin } from "@/src/lib/isAdmin";
import { getSessionUserId } from "@/src/lib/session";
import { getStripe, getStripeWebhookSecret } from "@/src/lib/stripe";
import { sendOrderConfirmationEmail } from "@/src/lib/email";
import { getWebPush } from "@/src/lib/webpush";
import { POST as checkout } from "@/src/app/api/payment-intent/route";
import { POST as webhook } from "@/src/app/api/webhook/route";
import { POST as subscribe } from "@/src/app/api/save-subscription/route";
import { POST as logout } from "@/src/app/api/auth/logout/route";
import { GET as slides } from "@/src/app/api/hero-slides/route";
import { revokeSession } from "@/src/lib/session";
import { rateLimit } from "@/src/lib/ratelimit";
import Stripe from "stripe";

jest.mock("@/src/lib/db", () => ({
  prisma: {
    order: { findUnique: jest.fn(), updateMany: jest.fn() },
    pushSubscription: { upsert: jest.fn() },
    heroSlide: { findMany: jest.fn() },
  },
}));
jest.mock("@/src/lib/csrf", () => ({ verifyCsrf: jest.fn() }));
jest.mock("@/src/lib/isAdmin", () => ({ isAdmin: jest.fn() }));
jest.mock("@/src/lib/session", () => ({
  getSessionUserId: jest.fn(),
  revokeSession: jest.fn(),
}));
jest.mock("@/src/lib/stripe", () => ({ getStripe: jest.fn(), getStripeWebhookSecret: jest.fn() }));
jest.mock("@/src/lib/email", () => ({ sendOrderConfirmationEmail: jest.fn() }));
jest.mock("@/src/lib/webpush", () => ({ getWebPush: jest.fn() }));
jest.mock("@/src/lib/ratelimit", () => ({ rateLimit: jest.fn().mockResolvedValue(true) }));

const stripe = {
  checkout: { sessions: { create: jest.fn() } },
  webhooks: { constructEvent: jest.fn() },
};
const pendingOrder = {
  id: "order-1",
  userId: "owner",
  firstName: "Customer",
  email: "customer@example.com",
  user: { isGuest: false },
  items: [{ productId: "perfume", product: { status: "active" } }],
  paymentMethod: "STRIPE",
  paymentStatus: "PENDING",
  status: "PENDING",
  totalAmount: 159.50,
  createdAt: new Date(),
};
const post = (body = {}, headers = {}) => new Request("http://localhost/api", {
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});
const originalUrl = process.env.NEXT_PUBLIC_URL;

beforeEach(() => {
  process.env.NEXT_PUBLIC_URL = "http://localhost:3000";
  verifyCsrf.mockResolvedValue(true);
  getSessionUserId.mockResolvedValue("owner");
  isAdmin.mockResolvedValue({ role: "USER" });
  getStripe.mockReturnValue(stripe);
  getStripeWebhookSecret.mockReturnValue("mock-signing-secret");
  stripe.checkout.sessions.create.mockResolvedValue({ url: "https://checkout.stripe.com/test" });
  prisma.order.findUnique.mockResolvedValue(pendingOrder);
  sendOrderConfirmationEmail.mockResolvedValue(undefined);
});
afterEach(() => {
  if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_URL;
  else process.env.NEXT_PUBLIC_URL = originalUrl;
});

test("checkout rejects missing CSRF before any order lookup", async () => {
  verifyCsrf.mockResolvedValue(false);
  expect((await checkout(post({ orderId: "order-1" }))).status).toBe(403);
  expect(prisma.order.findUnique).not.toHaveBeenCalled();
  expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
});

test("checkout rejects limited requests before reading an order or contacting Stripe", async () => {
  rateLimit.mockResolvedValueOnce(false);
  expect((await checkout(post({ orderId: "order-1" }))).status).toBe(429);
  expect(rateLimit).toHaveBeenCalledWith("stripe-checkout:owner", 10, "1 m");
  expect(prisma.order.findUnique).not.toHaveBeenCalled();
  expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
});

test("checkout denies a different account and guest access to an account order", async () => {
  getSessionUserId.mockResolvedValueOnce("another-account").mockResolvedValueOnce(null);
  const request = { orderId: "order-1", email: pendingOrder.email };
  expect((await checkout(post(request))).status).toBe(404);
  expect((await checkout(post(request))).status).toBe(404);
  expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
});

test("checkout accepts an unlinked guest order only with matching email and uses persisted price", async () => {
  getSessionUserId.mockResolvedValue(null);
  prisma.order.findUnique.mockResolvedValue({ ...pendingOrder, userId: null, user: null });
  expect((await checkout(post({ orderId: "order-1", email: "other@example.com" }))).status).toBe(404);
  expect((await checkout(post({ orderId: "order-1", email: "CUSTOMER@example.com", amount: 1 }))).status).toBe(200);
  expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
    expect.objectContaining({
      line_items: [expect.objectContaining({ price_data: expect.objectContaining({ unit_amount: 15950 }) })],
      payment_intent_data: { metadata: { orderId: "order-1" } },
    }),
    { idempotencyKey: "order-checkout:order-1" },
  );
});

test("unconfigured Stripe declines checkout without a database request", async () => {
  getStripe.mockReturnValue(null);
  expect((await checkout(post({ orderId: "order-1" }))).status).toBe(503);
  expect(prisma.order.findUnique).not.toHaveBeenCalled();
});

test("completed or expired provider sessions cannot be used as checkout URLs", async () => {
  const url = "https://checkout.stripe.com/test";
  stripe.checkout.sessions.create
    .mockResolvedValueOnce({ status: "complete", url })
    .mockResolvedValueOnce({ status: "expired", url })
    .mockResolvedValueOnce({ status: "open", url: null });
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await checkout(post({ orderId: "order-1" }));
    expect(response.status).toBe(409);
    expect(await response.json()).not.toHaveProperty("checkoutUrl");
  }
});

test("an order outside the provider idempotency window cannot create another session", async () => {
  prisma.order.findUnique.mockResolvedValueOnce({ ...pendingOrder, createdAt: new Date(Date.now() - 24 * 3600 * 1000) });
  expect((await checkout(post({ orderId: "order-1" }))).status).toBe(409);
  expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
});

test.each([1.99, 10.001, -1])("rejects unsupported AED total %s before involving Stripe", async totalAmount => {
  prisma.order.findUnique.mockResolvedValueOnce({ ...pendingOrder, totalAmount });
  expect((await checkout(post({ orderId: "order-1" }))).status).toBe(400);
  expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
});

test("checkout cannot initiate a charge without webhook signing configuration", async () => {
  getStripeWebhookSecret.mockReturnValue(null);
  const response = await checkout(post({ orderId: "order-1" }));
  expect(response.status).toBe(503);
  expect(prisma.order.findUnique).not.toHaveBeenCalled();
  expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
});

describe("signed Stripe events", () => {
  const signature = { "stripe-signature": "mock-signature" };
  const event = {
    type: "payment_intent.succeeded",
    livemode: false,
    data: { object: { id: "pi_test", status: "succeeded", currency: "aed", amount: 15950, amount_received: 15950, metadata: { orderId: "order-1" } } },
  };

  beforeEach(() => {
    stripe.webhooks.constructEvent.mockReturnValue(event);
  });

  test("rejects signature failures without writing payment state", async () => {
    stripe.webhooks.constructEvent.mockImplementationOnce(() => { throw new Error("signature rejected"); });
    expect((await webhook(post({}, signature))).status).toBe(400);
    expect(prisma.order.updateMany).not.toHaveBeenCalled();
  });

  test("the real Stripe verifier accepts signed bytes and rejects a changed body", async () => {
    const verifier = new Stripe("sk_test_syntheticFixture0123456789");
    getStripe.mockReturnValue(verifier);
    prisma.order.updateMany.mockResolvedValue({ count: 1 });
    const body = JSON.stringify(event);
    const stripeSignature = verifier.webhooks.generateTestHeaderString({ payload: body, secret: "mock-signing-secret" });
    const request = (value) => new Request("http://localhost/api/webhook", {
      method: "POST", body: value, headers: { "stripe-signature": stripeSignature },
    });
    expect((await webhook(request(body + " "))).status).toBe(400);
    expect(prisma.order.updateMany).not.toHaveBeenCalled();
    expect((await webhook(request(body))).status).toBe(200);
    expect(prisma.order.updateMany).toHaveBeenCalledTimes(1);
  });

  test("rejects a signed live event without reading order data", async () => {
    stripe.webhooks.constructEvent.mockReturnValueOnce({ ...event, livemode: true });
    expect((await webhook(post({}, signature))).status).toBe(400);
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
  });

  test("ignores failed payment attempts and mismatched totals", async () => {
    stripe.webhooks.constructEvent
      .mockReturnValueOnce({ ...event, type: "payment_intent.payment_failed" })
      .mockReturnValueOnce({ ...event, data: { object: { ...event.data.object, amount_received: 1 } } });
    expect((await webhook(post({}, signature))).status).toBe(200);
    expect((await webhook(post({}, signature))).status).toBe(200);
    expect(prisma.order.updateMany).not.toHaveBeenCalled();
  });

  test("only the first pending-to-paid transition sends a confirmation", async () => {
    prisma.order.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    expect((await webhook(post({}, signature))).status).toBe(200);
    expect((await webhook(post({}, signature))).status).toBe(200);
    expect(prisma.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ paymentMethod: "STRIPE", paymentStatus: "PENDING", status: "PENDING" }),
      data: expect.objectContaining({ paymentStatus: "PAID", stripePaymentId: "pi_test" }),
    }));
    expect(sendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
  });

  test("database errors return a retryable response with a generic body", async () => {
    prisma.order.updateMany.mockRejectedValueOnce(new Error("private database detail"));
    const response = await webhook(post({}, signature));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Webhook processing failed" });
    expect(sendOrderConfirmationEmail).not.toHaveBeenCalled();
  });
});

test("push subscriptions require an administrator, CSRF and a recognized provider", async () => {
  const subscription = {
    endpoint: "https://fcm.googleapis.com/fcm/send/subscription",
    keys: { auth: "a".repeat(22), p256dh: "b".repeat(87) },
  };
  expect((await subscribe(post(subscription))).status).toBe(403);
  isAdmin.mockResolvedValue({ role: "ADMIN" });
  verifyCsrf.mockResolvedValueOnce(false);
  expect((await subscribe(post(subscription))).status).toBe(403);
  expect((await subscribe(post({ ...subscription, endpoint: "https://example.org/push" }))).status).toBe(400);
  expect(prisma.pushSubscription.upsert).not.toHaveBeenCalled();
  expect((await subscribe(post(subscription))).status).toBe(201);
  expect(prisma.pushSubscription.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: {} }));
});

test("push registration leaves subscriptions untouched when VAPID is unavailable", async () => {
  isAdmin.mockResolvedValue({ role: "ADMIN" });
  getWebPush.mockImplementationOnce(() => { throw new Error("internal configuration details"); });
  const response = await subscribe(post({
    endpoint: "https://fcm.googleapis.com/fcm/send/subscription",
    keys: { auth: "a".repeat(22), p256dh: "b".repeat(87) },
  }));
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "Subscription unavailable" });
  expect(prisma.pushSubscription.upsert).not.toHaveBeenCalled();
});

test("logout requires CSRF and reports failed revocation", async () => {
  verifyCsrf.mockResolvedValueOnce(false);
  expect((await logout()).status).toBe(403);
  expect(revokeSession).not.toHaveBeenCalled();
  revokeSession.mockRejectedValueOnce(new Error("private database detail"));
  expect((await logout()).status).toBe(503);
});

test("public slide requests only query published slides and draft access requires admin", async () => {
  prisma.heroSlide.findMany.mockResolvedValue([]);
  expect((await slides(new Request("http://localhost/api/hero-slides"))).status).toBe(200);
  expect(prisma.heroSlide.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { published: true } }));
  expect((await slides(new Request("http://localhost/api/hero-slides?scope=admin"))).status).toBe(403);
  expect(prisma.heroSlide.findMany).toHaveBeenCalledTimes(1);
});
