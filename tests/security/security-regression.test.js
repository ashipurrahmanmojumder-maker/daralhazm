jest.mock("@/src/lib/db", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    emailVerificationToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    passwordResetToken: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    session: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    order: {
      findUnique: jest.fn(),
    },
    storeSettings: {
      findFirst: jest.fn(),
    },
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
}));
jest.mock("@/src/lib/ratelimit", () => ({ rateLimit: jest.fn() }));
jest.mock("@/src/lib/email", () => ({
  sendMail: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  sendOrderConfirmationEmail: jest.fn(),
}));
jest.mock("@/src/lib/emailTemplate", () => ({
  emailVerificationTemplate: jest.fn(() => "verification template"),
}));
jest.mock("@/src/lib/redis", () => ({
  redis: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
}));
jest.mock("@/src/lib/notify", () => ({ sendPushToAll: jest.fn() }));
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
import { sendMail, sendPasswordResetEmail } from "@/src/lib/email";
import { isAdmin } from "@/src/lib/isAdmin";
import { OrderResolvers } from "@/src/modules/order/orderResolvers";
import { POST as register } from "@/src/app/api/auth/register/route";
import { POST as login } from "@/src/app/api/auth/login/route";
import { POST as verifyEmail } from "@/src/app/api/auth/verify-email/route";
import { POST as requestPasswordReset } from "@/src/app/api/auth/request-password-reset/route";
import { POST as resetPassword } from "@/src/app/api/auth/reset-password/route";
import { POST as createHeroSlide } from "@/src/app/api/hero-slides/route";
import { POST as markNotificationsRead } from "@/src/app/api/notification/mark-read/route";
import { GET as getInvoice } from "@/src/app/api/invoice/[id]/route";
import { POST as graphqlRequest } from "@/src/app/api/graphql/route";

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
  sendPasswordResetEmail.mockResolvedValue(undefined);
  createSession.mockResolvedValue(undefined);
  getSessionUserId.mockResolvedValue(null);
  prisma.user.findUnique.mockResolvedValue(null);
});

describe("customer registration and login", () => {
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
    expect(prisma.emailVerificationToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tokenHash: "hash:synthetic-verification-token" }),
      }),
    );
    expect(sendMail).toHaveBeenCalled();
    expect(JSON.stringify(body)).not.toContain("synthetic-verification-token");
  });

  test("does not create sessions for unverified users and creates one after valid login", async () => {
    const user = { id: "customer-1", passwordHash: "stored-hash", emailVerified: false };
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
    expect(JSON.stringify(await responseBody(validResponse))).not.toContain("correct-horse-42");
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
    prisma.emailVerificationToken.update.mockResolvedValue({});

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

  test("does not reveal whether a reset email exists", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const response = await requestPasswordReset(jsonRequest("/api/auth/request-password-reset", {
      email: "unknown@example.test",
    }));

    expect(response.status).toBe(200);
    expect(await responseBody(response)).toEqual({ ok: true });
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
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
