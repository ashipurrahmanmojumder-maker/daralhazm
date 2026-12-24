jest.mock("@/src/components/layout/DocumentLayout", () => ({ __esModule: true, default: ({ children }) => children, documentMetadata: {}, documentViewport: {} }));
jest.mock("@/src/lib/db", () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    emailVerificationToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    passwordResetToken: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    paymentSetting: { findFirst: jest.fn(), create: jest.fn() },
    mediaAsset: { create: jest.fn() },
    session: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    order: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    storeSettings: {
      findFirst: jest.fn(),
    },
    product: { findMany: jest.fn() },
    notification: {
      updateMany: jest.fn(),
    },
    heroSlide: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock("@/src/lib/csrf", () => ({ verifyCsrf: jest.fn() }));
jest.mock("next/navigation", () => ({
  redirect: jest.fn((path) => { throw new Error(path); }),
}));
jest.mock("@/src/app/(admin)/AdminLayoutClient", () => ({ __esModule: true, default: () => null }));
jest.mock("@/src/lib/session", () => ({
  createSession: jest.fn(),
  getSessionUserId: jest.fn(),
  revokeSession: jest.fn(),
}));
jest.mock("@/src/lib/password", () => ({
  hashPassword: jest.fn(),
  verifyPassword: jest.fn(),
}));
jest.mock("@/src/lib/crypto", () => ({
  randomToken: jest.fn(),
  sha256: jest.fn((value) => `hash:${value}`),
  generateResetCode: jest.fn(),
  digestResetCode: jest.fn((userId, code) => `digest:${userId}:${code}`),
}));
jest.mock("@/src/lib/ratelimit", () => ({ rateLimit: jest.fn() }));
jest.mock("@/src/lib/email", () => ({
  isEmailConfigured: jest.fn(),
  sendMail: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  sendOrderConfirmationEmail: jest.fn(),
}));
jest.mock("@/src/lib/redis", () => ({
  redis: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
}));
jest.mock("@/src/lib/notify", () => ({ sendPushToAll: jest.fn() }));
jest.mock("@/src/lib/stripe", () => ({ getStripe: jest.fn(), getStripeWebhookSecret: jest.fn() }));
jest.mock("@react-pdf/renderer", () => ({
  renderToStream: jest.fn(async () => new ReadableStream()),
}));
jest.mock("@/src/components/pdf/InvoiceDocument", () => ({
  __esModule: true,
  default: () => null,
}));

import { prisma } from "@/src/lib/db";
import { verifyCsrf } from "@/src/lib/csrf";
import { createSession, getSessionUserId } from "@/src/lib/session";
import { hashPassword, verifyPassword } from "@/src/lib/password";
import { randomToken, generateResetCode } from "@/src/lib/crypto";
import { rateLimit } from "@/src/lib/ratelimit";
import { isEmailConfigured, sendMail, sendPasswordResetEmail } from "@/src/lib/email";
import { isAdmin } from "@/src/lib/isAdmin";
import { OrderResolvers } from "@/src/modules/order/orderResolvers";
import { POST as register } from "@/src/app/api/auth/register/route";
import { POST as login } from "@/src/app/api/auth/login/route";
import { POST as mediaUpload } from "@/src/app/api/admin/media/route";
import { createHash } from "node:crypto";
import AdminLayout from "@/src/app/(admin)/layout";
import AccountLayout from "@/src/app/(public)/[locale]/account/layout";
import { DashboardResolvers } from "@/src/modules/dashboard/dasboardResolvers";
import { ProductResolvers } from "@/src/modules/product/productResolvers";
import { saveProductGallery } from "@/src/lib/product-gallery-db";
import { POST as verifyEmail } from "@/src/app/api/auth/verify-email/route";
import { POST as requestPasswordReset } from "@/src/app/api/auth/request-password-reset/route";
import { POST as resetPassword } from "@/src/app/api/auth/reset-password/route";
import { POST as createHeroSlide } from "@/src/app/api/hero-slides/route";
import { POST as markNotificationsRead } from "@/src/app/api/notification/mark-read/route";
import { GET as getInvoice } from "@/src/app/api/invoice/[id]/route";
import { POST as graphqlRequest } from "@/src/app/api/graphql/route";
import { deleteAccount } from "@/src/modules/user/actions";
import { UserResolvers } from "@/src/modules/user/userResolvers";

test("product and account deletion require an empty order history inside the transaction", async () => {
  prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: true });
  getSessionUserId.mockResolvedValue("customer-1");
  const protectedDelete = jest.fn().mockRejectedValue(new Error("order history exists"));
  const tx = { product: { delete: protectedDelete }, user: { delete: protectedDelete } };
  prisma.$transaction.mockImplementation(callback => callback(tx));

  await expect(ProductResolvers.Mutation.deleteProduct(null, { slug: "perfume" }, { userId: "admin-1" })).rejects.toThrow();
  await expect(UserResolvers.Mutation.deleteUser(null, { id: "customer-1" }, { userId: "admin-1" })).rejects.toThrow();
  await expect(deleteAccount("customer-1")).resolves.toMatchObject({ success: false });

  expect(protectedDelete.mock.calls).toEqual([
    [{ where: { slug: "perfume", OrderItem: { none: {} }, SalesItem: { none: {} } } }],
    [{ where: { id: "customer-1", Order: { none: {} } } }],
    [{ where: { id: "customer-1", Order: { none: {} } } }],
  ]);
  expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: "Serializable" });
});

test("new fulfillment transitions reject customers and do not bypass the paid Stripe filter", async () => {
  const args = { id: "order-1", status: "SHIPPED" };
  const update = jest.fn().mockResolvedValue({ id: "order-1", status: "SHIPPED" });
  prisma.order.update = update;
  try {
    prisma.user.findUnique.mockResolvedValueOnce({ role: "USER", emailVerified: true });
    await expect(OrderResolvers.Mutation.updateOrderStatus(null, args, { userId: "customer-1" })).rejects.toThrow();
    expect(update).not.toHaveBeenCalled();
    prisma.user.findUnique.mockResolvedValueOnce({ role: "ADMIN", emailVerified: true });
    await expect(OrderResolvers.Mutation.updateOrderStatus(null, args, { userId: "admin-1" })).resolves.toMatchObject({ status: "SHIPPED" });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "order-1", status: "PROCESSING", OR: [
        { paymentMethod: "COD", paymentStatus: "PENDING" },
        { paymentMethod: "STRIPE", paymentStatus: "PAID" },
      ] },
    }));
  } finally {
    delete prisma.order.update;
  }
});

test("a retried checkout attempt returns the same order without touching inventory", async () => {
  const input = {
    checkoutAttemptId: "b61dc12f-96f0-46f1-a3ff-867e66b15c8e",
    paymentMethod: "COD",
    items: [{ productId: "perfume", quantity: 1, price: 135 }],
  };
  const order = { id: "previous-order" };
  prisma.order.findUnique.mockResolvedValueOnce(order).mockResolvedValueOnce(order).mockResolvedValueOnce(order);
  const context = { userId: "customer-1" };
  await expect(OrderResolvers.Mutation.createOrder(null, { input }, context)).resolves.toBe(order);
  await expect(OrderResolvers.Mutation.createOrder(null, { input }, context)).resolves.toBe(order);
  expect(prisma.order.findUnique.mock.calls[0]).toEqual(prisma.order.findUnique.mock.calls[1]);
  await OrderResolvers.Mutation.createOrder(null, { input }, { userId: "customer-2" });
  expect(prisma.order.findUnique.mock.calls[2][0].where.id).not.toBe(prisma.order.findUnique.mock.calls[0][0].where.id);
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test.each([["stale cart", 120, false], ["concurrent change", 135, true]])(
  "checkout rejects a %s without creating an order",
  async (_scenario, submittedPrice, entersTransaction) => {
    prisma.paymentSetting.findFirst.mockResolvedValue({ codEnabled: true });
    prisma.storeSettings.findFirst.mockResolvedValue({});
    prisma.product.findMany.mockResolvedValue([{ id: "perfume", name: "Perfume", status: "active", price: 135 }]);
    const stockUpdate = jest.fn().mockResolvedValue({ count: 0 });
    const orderCreate = jest.fn();
    prisma.$transaction.mockImplementation(callback => callback({
      product: { updateMany: stockUpdate },
      order: { create: orderCreate },
    }));

    await expect(OrderResolvers.Mutation.createOrder(null, {
      input: { checkoutAttemptId: "b61dc12f-96f0-46f1-a3ff-867e66b15c8e", paymentMethod: "COD", items: [{ productId: "perfume", quantity: 1, price: submittedPrice }] },
    }, { userId: "customer-1" })).rejects.toThrow(/refresh your cart/i);

    if (entersTransaction) {
      expect(stockUpdate).toHaveBeenCalledWith({
        where: { id: "perfume", status: "active", price: 135, quantity: { gte: 1 } },
        data: { quantity: { decrement: 1 } },
      });
    } else {
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }
    expect(orderCreate).not.toHaveBeenCalled();
  }
);

test.each([
  ["login", login, "login:192.0.2.10", 5, "1 m"],
  ["register", register, "reg:192.0.2.10", 3, "5 m"],
  ["request-password-reset", requestPasswordReset, "reset:192.0.2.10", 3, "5 m"],
])("%s rejects a limited request before account lookup or email", async (path, handler, key, limit, duration) => {
  rateLimit.mockResolvedValueOnce(false);
  const result = await handler(jsonRequest(`/api/auth/${path}`, validRegistration, {
    "x-forwarded-for": "192.0.2.10",
  }));
  expect(result.status).toBe(429);
  expect(rateLimit).toHaveBeenCalledWith(key, limit, duration);
  expect(prisma.user.findUnique).not.toHaveBeenCalled();
  expect(prisma.user.create).not.toHaveBeenCalled();
  expect(sendPasswordResetEmail).not.toHaveBeenCalled();
});

const validRegistration = {
  email: "customer@example.test",
  password: "correct-horse-42",
  confirmPassword: "correct-horse-42",
  firstName: "Test",
  lastName: "Customer",
  phoneNumber: "+971501234567",
  terms: true,
};

function jsonRequest(path, body, headers = {}) {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function responseBody(response) {
  return response.json();
}

function orderRecord(overrides = {}) {
  return {
    id: "order-1",
    userId: "customer-1",
    email: "customer@example.test",
    user: { isGuest: false },
    items: [],
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  verifyCsrf.mockResolvedValue(true);
  rateLimit.mockResolvedValue(true);
  prisma.$transaction.mockImplementation(async (operations) => {
    if (typeof operations === "function") {
      return operations(prisma);
    }
    return Promise.all(operations);
  });
  hashPassword.mockResolvedValue("hashed-password");
  verifyPassword.mockResolvedValue(true);
  randomToken.mockReturnValue("synthetic-verification-token");
  generateResetCode.mockReturnValue("123456");
  sendMail.mockResolvedValue(undefined);
  isEmailConfigured.mockReturnValue(true);
  sendPasswordResetEmail.mockResolvedValue(undefined);
  createSession.mockResolvedValue(undefined);
  getSessionUserId.mockResolvedValue(null);
  prisma.user.findUnique.mockResolvedValue(null);
});

describe("customer registration and login", () => {
  const appUrl = process.env.APP_URL;
  beforeEach(() => { process.env.APP_URL = "http://localhost:3000"; });
  afterEach(() => {
    if (appUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = appUrl;
  });

  test("refuses registration before any write when verification mail is unavailable", async () => {
    isEmailConfigured.mockReturnValue(false);
    const response = await register(jsonRequest("/api/auth/register", validRegistration));
    expect(response.status).toBe(503);
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.emailVerificationToken.create).not.toHaveBeenCalled();
  });

  test("requires CSRF before registration and does not create an account", async () => {
    verifyCsrf.mockResolvedValue(false);

    const response = await register(jsonRequest("/api/auth/register", validRegistration));

    expect(response.status).toBe(403);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  test("registers an account, stores only a token hash and does not return the verification token", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: "customer-1" });

    const response = await register(jsonRequest("/api/auth/register", validRegistration));
    const body = await responseBody(response);

    expect(response.status).toBe(200);
    expect(body).toEqual({ ok: true });
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          EmailVerificationToken: { create: { tokenHash: "hash:synthetic-verification-token", expiresAt: expect.any(Date) } },
        }),
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      text: expect.stringContaining("/auth/verify#token=synthetic-verification-token"),
    }), "verify-email/customer-1");
    expect(JSON.stringify(body)).not.toContain("synthetic-verification-token");
  });

  test("does not create sessions for unverified users and creates one after valid login", async () => {
    const user = { id: "customer-1", passwordHash: "stored-hash", emailVerified: false, role: "USER" };
    prisma.user.findUnique.mockResolvedValue(user);
    const request = () => jsonRequest("/api/auth/login", {
      email: "customer@example.test",
      password: "correct-horse-42",
    });

    const unverifiedResponse = await login(request());
    expect(unverifiedResponse.status).toBe(403);
    expect(createSession).not.toHaveBeenCalled();

    user.emailVerified = true;
    const validResponse = await login(request());
    expect(validResponse.status).toBe(200);
    expect(createSession).toHaveBeenCalledWith("customer-1");
    expect(await responseBody(validResponse)).toEqual({ ok: true, role: "USER", redirectTo: "/account" });
  });

  test.each([
    ["ADMIN", null, "/dashboard"],
    ["ADMIN", "/dashboard/settings/payments", "/dashboard/settings/payments"],
    ["ADMIN", "/dashboard/missing", "/dashboard"],
    ["USER", "/dashboard/products", "/account"],
    ["USER", "/products/oud?tab=reviews", "/products/oud?tab=reviews"],
    ["USER", "/dashboard%2fproducts", "/account"],
    ["ADMIN", "//external.example", "/dashboard"],
    ["ADMIN", "javascript:alert(1)", "/dashboard"],
  ])("resolves the %s login callback %s on the server", async (role, callbackUrl, redirectTo) => {
    prisma.user.findUnique.mockResolvedValue({ id: "user-1", passwordHash: "stored-hash", emailVerified: true, role });
    const response = await login(jsonRequest("/api/auth/login", {
      email: "customer@example.test", password: "correct-horse-42", callbackUrl,
    }));
    expect(response.status).toBe(200);
    expect(await responseBody(response)).toEqual({ ok: true, role, redirectTo });
  });
});

describe("email verification and password reset", () => {
  test("consumes a valid email verification token and rejects replay", async () => {
    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      userId: "customer-1",
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    prisma.user.update.mockResolvedValue({});
    prisma.emailVerificationToken.updateMany.mockResolvedValue({ count: 1 });

    const validResponse = await verifyEmail(jsonRequest("/api/auth/verify-email", {
      token: "synthetic-verification-token",
    }));

    expect(validResponse.status).toBe(200);
    expect(prisma.$transaction).toHaveBeenCalled();

    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      userId: "customer-1",
      usedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    });
    const replayResponse = await verifyEmail(jsonRequest("/api/auth/verify-email", {
      token: "synthetic-verification-token",
    }));
    expect(replayResponse.status).toBe(400);

    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      userId: "customer-1",
      usedAt: null,
      expiresAt: new Date(Date.now() - 60_000),
    });
    const expiredResponse = await verifyEmail(jsonRequest("/api/auth/verify-email", {
      token: "synthetic-verification-token",
    }));
    expect(expiredResponse.status).toBe(400);
  });

  test("concurrent email verification only accepts the request that consumes the token", async () => {
    prisma.emailVerificationToken.findUnique.mockResolvedValue({
      userId: "customer-1",
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    prisma.emailVerificationToken.updateMany.mockResolvedValueOnce({ count: 0 });
    const response = await verifyEmail(jsonRequest("/api/auth/verify-email", {
      token: "synthetic-verification-token",
    }));
    expect(response.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  test("stores a per-user digest when emailing a password reset code", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: "customer-1",
      email: "customer@example.test",
      firstName: "Customer",
    });
    const response = await requestPasswordReset(jsonRequest("/api/auth/request-password-reset", {
      email: "customer@example.test",
    }));
    expect(response.status).toBe(200);
    expect(prisma.passwordResetToken.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ resetCode: "digest:customer-1:123456" }),
    }));
    expect(sendPasswordResetEmail).toHaveBeenCalledWith("customer@example.test", "123456", "Customer", "en", expect.any(String));
  });

  test("does not reveal whether a reset email exists", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const response = await requestPasswordReset(jsonRequest("/api/auth/request-password-reset", {
      email: "unknown@example.test",
    }));

    expect(response.status).toBe(200);
    expect(await responseBody(response)).toEqual({ ok: true });
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  test("reports unavailable rate limiting before account lookup and never sends a reset email", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      rateLimit.mockRejectedValueOnce(new Error("private provider detail"));
      const response = await requestPasswordReset(jsonRequest("/api/auth/request-password-reset", {
        email: "customer@example.test",
      }));
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "unavailable" });
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(sendPasswordResetEmail).not.toHaveBeenCalled();
      expect(log).toHaveBeenCalledWith("[password-recovery] Request rate limiter unavailable");
    } finally {
      log.mockRestore();
    }
  });

  test("rejects invalid reset addresses before accessing the limiter or database", async () => {
    const response = await requestPasswordReset(jsonRequest("/api/auth/request-password-reset", {
      email: "invalid",
    }));
    expect(response.status).toBe(400);
    expect(rateLimit).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  test("keeps delivery failures private and logs only the failed stage", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      prisma.user.findUnique.mockResolvedValue({ id: "customer-1", email: "customer@example.test", firstName: "Customer" });
      sendPasswordResetEmail.mockRejectedValueOnce(new Error("private provider detail"));
      const response = await requestPasswordReset(jsonRequest("/api/auth/request-password-reset", {
        email: "customer@example.test",
      }));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });
      expect(log).toHaveBeenCalledWith("[password-recovery] Failed during email delivery");
    } finally {
      log.mockRestore();
    }
  });

  test("rate limits the password reset submission endpoint", async () => {
    rateLimit.mockResolvedValue(false);

    const response = await resetPassword(jsonRequest("/api/auth/reset-password", {
      email: "customer@example.test",
      code: "123456",
      password: "new-password-123",
    }, { "x-forwarded-for": "192.0.2.10" }));

    expect(response.status).toBe(429);
    expect(rateLimit).toHaveBeenCalledWith("reset-password:192.0.2.10", 5, "5 m");
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  test("consumes a reset code atomically, changes the password and revokes sessions", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: "customer-1" });
    prisma.passwordResetToken.findFirst.mockResolvedValue({ id: "reset-1" });
    prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.update.mockResolvedValue({});
    prisma.session.updateMany.mockResolvedValue({ count: 2 });

    const response = await resetPassword(jsonRequest("/api/auth/reset-password", {
      email: "customer@example.test",
      code: "123456",
      password: "new-password-123",
    }));

    expect(response.status).toBe(200);
    expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: "reset-1", usedAt: null }),
      }),
    );
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "customer-1" },
      data: { passwordHash: "hashed-password" },
    });
    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { userId: "customer-1" },
      data: { revoked: true },
    });
  });

  test("rejects a reset code already consumed by a concurrent request", async () => {
    const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});
    prisma.user.findUnique.mockResolvedValue({ id: "customer-1" });
    prisma.passwordResetToken.findFirst.mockResolvedValue({ id: "reset-1" });
    prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });

    const response = await resetPassword(jsonRequest("/api/auth/reset-password", {
      email: "customer@example.test",
      code: "123456",
      password: "new-password-123",
    }));

    expect(response.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.session.updateMany).not.toHaveBeenCalled();
    expect(errorLog.mock.calls.flat().join(" ")).not.toContain("123456");
    errorLog.mockRestore();
  });
});

describe("REST and GraphQL authorization", () => {
  describe("development media upload", () => {
    function mediaRequest(purpose = "products", bytes = [0xff, 0xd8, 0xff]) {
      const form = new FormData();
      form.set("purpose", purpose);
      form.set("file", new File([Uint8Array.from(bytes)], "test.jpg", { type: "image/jpeg" }));
      return new Request("http://localhost/api/admin/media", { method: "POST", body: form });
    }

    test("rejects missing CSRF, anonymous sessions and customers before requesting media storage", async () => {
      const provider = jest.spyOn(global, "fetch").mockResolvedValue(new Response(null, { status: 500 }));
      try {
        verifyCsrf.mockResolvedValueOnce(false);
        expect((await mediaUpload(mediaRequest())).status).toBe(403);
        getSessionUserId.mockResolvedValueOnce(null).mockResolvedValueOnce("customer-1");
        expect((await mediaUpload(mediaRequest())).status).toBe(401);
        prisma.user.findUnique.mockResolvedValueOnce({ role: "USER", emailVerified: true });
        expect((await mediaUpload(mediaRequest())).status).toBe(403);
        expect(provider).not.toHaveBeenCalled();
      } finally {
        provider.mockRestore();
      }
    });

    test("validates image type, size and namespace, then signs only a new development asset", async () => {
      jest.replaceProperty(process, "env", {
        ...process.env,
        NODE_ENV: "development",
        VERCEL: undefined,
        VERCEL_ENV: undefined,
        CLOUDINARY_DEVELOPMENT_UPLOADS: "true",
        CLOUDINARY_CLOUD_NAME: "jirrofai",
        CLOUDINARY_API_KEY: "fixture-key",
        CLOUDINARY_API_SECRET: "fixture-secret",
      });
      getSessionUserId.mockResolvedValue("admin-1");
      prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: true });
      const provider = jest.spyOn(global, "fetch").mockImplementation(async (url, { body }) => {
        expect(url).toBe("https://api.cloudinary.com/v1_1/jirrofai/image/upload");
        const publicId = body.get("public_id");
        const timestamp = body.get("timestamp");
        expect(publicId).toMatch(/^daralhazm\/development\/products\/[a-f0-9-]{36}$/);
        expect(body.get("overwrite")).toBe("false");
        expect(body.get("signature")).toBe(createHash("sha256").update(
          `allowed_formats=jpg,jpeg,png,webp&overwrite=false&public_id=${publicId}&timestamp=${timestamp}fixture-secret`
        ).digest("hex"));
        return Response.json({ public_id: publicId, asset_id: "a".repeat(32), version: 123, format: "jpg", resource_type: "image",
          width: 320, height: 240, bytes: 512 });
      });
      try {
        expect((await mediaUpload(mediaRequest("../other-project"))).status).toBe(400);
        expect((await mediaUpload(mediaRequest("products", [1, 2, 3]))).status).toBe(400);
        expect((await mediaUpload(mediaRequest("products", new Uint8Array(4 * 1024 * 1024 + 1)))).status).toBe(400);
        const result = await mediaUpload(mediaRequest());
        expect(result.status).toBe(201);
        expect(await result.json()).toEqual({
          public_id: expect.stringMatching(/^daralhazm\/development\/products\//),
          secure_url: expect.stringMatching(/^https:\/\/res\.cloudinary\.com\/jirrofai\/image\/upload\/v123\//),
        });
        expect(provider).toHaveBeenCalledTimes(1);
        expect(prisma.mediaAsset.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
          cloudName: "jirrofai", version: 123n, uploadedById: "admin-1",
          sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
        }) }));

        process.env.CLOUDINARY_CLOUD_NAME = "another-project";
        expect((await mediaUpload(mediaRequest())).status).toBe(503);
        process.env.CLOUDINARY_CLOUD_NAME = "jirrofai";
        process.env.NODE_ENV = "production";
        expect((await mediaUpload(mediaRequest())).status).toBe(503);
        expect(provider).toHaveBeenCalledTimes(1);
        process.env.NODE_ENV = "development";
        provider.mockResolvedValueOnce(Response.json({
          public_id: "other-project/products/foreign",
          asset_id: "a".repeat(32), version: 123, format: "jpg", resource_type: "image",
        }));
        expect((await mediaUpload(mediaRequest())).status).toBe(502);
      } finally {
        jest.restoreAllMocks();
      }
    });
  });

  test("rejects duplicate product image references before either catalog write", async () => {
    prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: true });
    const image = { url: "https://example.test/front.jpg", publicId: "front" };
    const data = { images: [image, image], featuredImage: 0 };
    const context = { userId: "admin-1" };
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(ProductResolvers.Mutation.createProduct(null, { data }, context)).rejects.toThrow("Remove duplicate product images");
      await expect(ProductResolvers.Mutation.updateProduct(null, { slug: "sample", data }, context)).rejects.toThrow("Remove duplicate product images");
    } finally {
      log.mockRestore();
    }
  });

  test("restricts draft editor queries to verified administrators", async () => {
    await expect(ProductResolvers.Query.adminProducts(null, {}, { userId: null })).rejects.toThrow("Unauthorized");
    prisma.user.findUnique.mockResolvedValue({ role: "USER", emailVerified: true });
    await expect(ProductResolvers.Query.adminProductBySlug(null, { slug: "draft" }, { userId: "customer-1" })).rejects.toThrow("Forbidden");
  });

  test("reorders registered images without replacing their IDs and saves both alt fields", async () => {
    const firstId = "daralhazm/development/products/1e4c26d1-104b-4274-a03c-8deb914c4cb6";
    const secondId = "daralhazm/development/products/1e4c26d1-104b-4274-a03c-8deb914c4cb7";
    const first = { url: "https://example.test/front.png", publicId: firstId };
    const second = { url: "https://example.test/back.png", publicId: secondId, altEn: " Back ", altAr: " خلفية " };
    const tx = {
      mediaAsset: { findMany: jest.fn().mockResolvedValue([
        { id: "asset-1", publicId: firstId, secureUrl: first.url },
        { id: "asset-2", publicId: secondId, secureUrl: second.url },
      ]) },
      cloudinaryImage: {
        update: jest.fn().mockImplementation(({ where }) => where),
        create: jest.fn(), deleteMany: jest.fn(),
      },
      product: { update: jest.fn() }, $executeRaw: jest.fn(),
    };
    const existing = [{ ...first, id: "image-1", mediaAssetId: "asset-1" }, { ...second, id: "image-2", mediaAssetId: "asset-2" }];
    await saveProductGallery(tx, "draft-1", [second, first], existing, 0);
    expect(tx.cloudinaryImage.update).toHaveBeenNthCalledWith(1, expect.objectContaining({
      where: { id: "image-2" }, data: expect.objectContaining({ position: 0, mediaAssetId: "asset-2", altEn: "Back", altAr: "خلفية" }),
    }));
    expect(tx.product.update).toHaveBeenCalledWith({ where: { id: "draft-1" }, data: { featuredImage: 0, featuredGalleryImageId: "image-2" } });
    expect(tx.cloudinaryImage.create).not.toHaveBeenCalled();
    await expect(saveProductGallery(tx, "draft-1", [{ ...first, url: second.url }], [], 0)).rejects.toThrow("registered product image");
  });

  test("returns an unset payment configuration without creating a row", async () => {
    prisma.paymentSetting.findFirst.mockResolvedValue(null);
    const response = await graphqlRequest(jsonRequest("/api/graphql", {
      query: "{ getPaymentSettings { stripeEnabled codEnabled } }",
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { getPaymentSettings: null } });
    expect(prisma.paymentSetting.create).not.toHaveBeenCalled();
  });

  test("protects dashboard and account layouts using the live session role", async () => {
    getSessionUserId.mockResolvedValue(null);
    await expect(AdminLayout({ children: null })).rejects.toThrow("/auth/login");
    await expect(AccountLayout({ children: null, params: Promise.resolve({ locale: "en" }) })).rejects.toThrow("/auth/login");
    expect(prisma.user.findFirst).not.toHaveBeenCalled();

    getSessionUserId.mockResolvedValue("customer-1");
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(AdminLayout({ children: null })).rejects.toThrow("/account/settings");
    expect(prisma.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "customer-1", role: "ADMIN", emailVerified: true },
    }));

    getSessionUserId.mockResolvedValue("admin-1");
    prisma.user.findFirst.mockResolvedValue({ firstName: "Admin", lastName: "Example", email: "admin@example.test" });
    await expect(AdminLayout({ children: "dashboard" })).resolves.toMatchObject({
      props: { locale: "en", children: { props: { children: "dashboard" } } },
    });
  });

  test("rejects anonymous and customer GraphQL access to dashboard data", async () => {
    const metrics = DashboardResolvers.Query.dashboardMetrics;
    await expect(metrics(null, {}, { userId: null })).rejects.toThrow();
    prisma.user.findUnique.mockResolvedValue({ role: "USER", emailVerified: true });
    await expect(metrics(null, {}, { userId: "customer-1" })).rejects.toThrow("Not authorized");
  });

  test("rejects cookie-authenticated administrator mutations without CSRF", async () => {
    verifyCsrf.mockResolvedValue(false);
    getSessionUserId.mockResolvedValue("admin-1");

    const slide = await createHeroSlide(jsonRequest("/api/hero-slides", {}));
    const notification = await markNotificationsRead();

    expect(slide.status).toBe(403);
    expect(notification.status).toBe(403);
    expect(prisma.heroSlide.create).not.toHaveBeenCalled();
    expect(prisma.notification.updateMany).not.toHaveBeenCalled();
  });

  test("blocks unauthenticated REST access and non-admin writes", async () => {
    getSessionUserId.mockResolvedValue(null);
    expect((await createHeroSlide(jsonRequest("/api/hero-slides", {}))).status).toBe(401);

    getSessionUserId.mockResolvedValue("customer-1");
    prisma.user.findUnique.mockResolvedValue({ role: "USER", emailVerified: true });
    expect((await markNotificationsRead()).status).toBe(403);
    expect(prisma.notification.updateMany).not.toHaveBeenCalled();
  });

  test("only treats a verified administrator as an administrator", async () => {
    prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: false });
    expect((await isAdmin("admin-1")).role).toBe("USER");

    prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: true });
    expect((await isAdmin("admin-1")).role).toBe("ADMIN");
  });

  test("protects GraphQL order access by authentication, ownership or guest email", async () => {
    const resolver = OrderResolvers.Query.orderById;

    await expect(resolver(null, { id: "order-1" }, { userId: null })).rejects.toThrow("Order not found");

    prisma.order.findUnique.mockResolvedValue(orderRecord({
      userId: "guest-user",
      user: { isGuest: true },
    }));
    const guestOrder = await resolver(
      null,
      { id: "order-1", email: " CUSTOMER@example.test " },
      { userId: null },
    );
    expect(guestOrder.id).toBe("order-1");

    await expect(resolver(
      null,
      { id: "order-1", email: "attacker@example.test" },
      { userId: null },
    )).rejects.toThrow("Order not found");

    prisma.order.findUnique.mockResolvedValue(orderRecord());
    expect((await resolver(null, { id: "order-1" }, { userId: "customer-1" })).id).toBe("order-1");
    await expect(resolver(null, { id: "order-1" }, { userId: "customer-2" })).rejects.toThrow("Order not found");
  });

  test("guest tracking requires a matching email and does not grant account ownership", async () => {
    const guest = orderRecord({ userId: null, user: null });
    prisma.order.findUnique.mockResolvedValue(guest);
    const lookup = (userId, email) => OrderResolvers.Query.orderById(null, { id: guest.id, email }, { userId });
    await expect(lookup(null, " CUSTOMER@example.test ")).resolves.toEqual(guest);
    await expect(lookup(null, undefined)).rejects.toThrow("Order not found");
    await expect(lookup(null, "other@example.test")).rejects.toThrow("Order not found");
    await expect(lookup("customer-1", guest.email)).rejects.toThrow("Order not found");
    prisma.order.findUnique.mockResolvedValue(orderRecord());
    await expect(lookup(null, guest.email)).rejects.toThrow("Order not found");
  });

  test("history is scoped to the session and the all-orders list requires a verified admin", async () => {
    const { ordersByUser, allOrders } = OrderResolvers.Query;
    const owner = { userId: "customer-1" };
    const admin = { userId: "admin-1" };
    prisma.order.findMany.mockResolvedValue([]);
    await expect(ordersByUser(null, owner, { userId: null })).rejects.toThrow("Forbidden");
    await expect(ordersByUser(null, owner, { userId: "other" })).rejects.toThrow("Forbidden");
    await expect(allOrders(null, {}, owner)).rejects.toThrow("Not authorized");
    prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: false });
    await expect(allOrders(null, {}, admin)).rejects.toThrow("Not authorized");
    expect(prisma.order.findMany).not.toHaveBeenCalled();
    await expect(ordersByUser(null, owner, owner)).resolves.toEqual([]);
    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: owner }));
    prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: true });
    await expect(allOrders(null, {}, admin)).resolves.toEqual([]);
  });

  test("a lost authenticated session cannot silently create a guest order", async () => {
    await expect(OrderResolvers.Mutation.createOrder(null, {
      input: { isGuest: false, items: [{ productId: "perfume", quantity: 1 }] },
    }, { userId: null })).rejects.toThrow();
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test("rejects a conflicting order owner before any database lookup", async () => {
    await expect(OrderResolvers.Mutation.createOrder(null, {
      input: { userId: "another-account", items: [{ productId: "perfume", quantity: 1 }] },
    }, { userId: "customer-1" })).rejects.toThrow();
    expect(prisma.storeSettings.findFirst).not.toHaveBeenCalled();
  });

  test("rejects foreign browser origins before resolving GraphQL operations", async () => {
    const response = await graphqlRequest(jsonRequest("/api/graphql", { query: "{ _empty }" }, {
      origin: "https://another-site.example",
    }));
    expect(response.status).toBe(403);
    expect(getSessionUserId).not.toHaveBeenCalled();
  });

  test("portable Preview admits only the configured HTTPS browser origin forwarded by its gateway", async () => {
    const env = process.env;
    process.env = { ...env, APP_DEPLOYMENT_ENV: "preview", VERCEL_ENV: "", VERCEL: "", APP_URL: "https://preview.example.invalid" };
    try {
      rateLimit.mockResolvedValue(true);
      const send = (origin, host = "preview.example.invalid") => graphqlRequest(new Request("https://127.0.0.1:3100/api/graphql", {
        method: "POST", headers: { "content-type": "application/json", origin, "x-forwarded-host": host, "x-forwarded-proto": "https" },
        body: JSON.stringify({ query: "{ __typename }" }),
      }));
      expect((await send("https://foreign.example.invalid")).status).toBe(403);
      expect((await send("https://127.0.0.1:3100")).status).toBe(403);
      expect((await send("https://preview.example.invalid", "foreign.example.invalid")).status).toBe(403);
      expect(getSessionUserId).not.toHaveBeenCalled();
      const allowed = await send("https://preview.example.invalid");
      expect(allowed.status).toBe(200);
      expect(await allowed.json()).toEqual({ data: { __typename: "Query" } });
    } finally {
      process.env = env;
    }
  });

  test("serves guest order tracking only when the server verifies the order email", async () => {
    const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});
    prisma.order.findUnique.mockResolvedValue(orderRecord({
      userId: "guest-user",
      user: { isGuest: true },
    }));
    const query = `query Track($id: ID!, $email: String) {
      orderById(id: $id, email: $email) { id }
    }`;
    const sendQuery = (email) => graphqlRequest(new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, variables: { id: "order-1", email } }),
    }));

    getSessionUserId.mockResolvedValue(null);
    const denied = await sendQuery("attacker@example.test");
    const deniedBody = await responseBody(denied);
    expect(deniedBody.data.orderById).toBeNull();
    expect(deniedBody.errors).toHaveLength(1);

    const allowed = await sendQuery(" CUSTOMER@example.test ");
    expect((await responseBody(allowed)).data.orderById.id).toBe("order-1");
    expect(errorLog.mock.calls.flat().join(" ")).not.toContain("attacker@example.test");
    errorLog.mockRestore();
  });

  test("requires authentication and owner/admin permission for invoice access", async () => {
    getSessionUserId.mockResolvedValue(null);
    expect((await getInvoice(new Request("http://localhost/api/invoice/order-1"), {
      params: Promise.resolve({ id: "order-1" }),
    })).status).toBe(401);

    getSessionUserId.mockResolvedValue("customer-2");
    prisma.user.findUnique.mockResolvedValue({ role: "USER", emailVerified: true });
    prisma.order.findUnique.mockResolvedValue(orderRecord());
    prisma.storeSettings.findFirst.mockResolvedValue(null);
    expect((await getInvoice(new Request("http://localhost/api/invoice/order-1"), {
      params: Promise.resolve({ id: "order-1" }),
    })).status).toBe(404);

    getSessionUserId.mockResolvedValue("customer-1");
    expect((await getInvoice(new Request("http://localhost/api/invoice/order-1"), {
      params: Promise.resolve({ id: "order-1" }),
    })).status).toBe(200);

    getSessionUserId.mockResolvedValue("admin-1");
    prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: true });
    expect((await getInvoice(new Request("http://localhost/api/invoice/order-1"), {
      params: Promise.resolve({ id: "order-1" }),
    })).status).toBe(200);
  });
});
