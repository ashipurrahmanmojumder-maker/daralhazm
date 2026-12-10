const mockCookieValues = new Map();
let mockRequestHeaders = new Headers();

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({
    get: (name) => {
      const value = mockCookieValues.get(name);
      return value === undefined ? undefined : { value };
    },
    set: (name, value) => mockCookieValues.set(name, value),
  })),
  headers: jest.fn(async () => mockRequestHeaders),
}));

jest.mock("@/src/lib/db", () => ({
  prisma: {
    session: {
      findUnique: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));

import { prisma } from "@/src/lib/db";
import { issueCsrf, verifyCsrf } from "@/src/lib/csrf";
import { getSessionUserId, revokeSession } from "@/src/lib/session";
import { SESSION_COOKIE } from "@/src/lib/cookies";
import { sha256 } from "@/src/lib/crypto";

beforeAll(() => {
  process.env.CSRF_COOKIE_SECRET = "test-only-csrf-secret-with-more-than-32-bytes";
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCookieValues.clear();
  mockRequestHeaders = new Headers();
});

test("validates issued CSRF tokens and rejects missing, mismatched and forged tokens", async () => {
  const token = await issueCsrf();
  const cookieName = "__host.csrf";
  expect(mockCookieValues.get(cookieName)).toBe(token);

  mockRequestHeaders = new Headers({ "x-csrf-token": token });
  expect(await verifyCsrf()).toBe(true);

  mockRequestHeaders = new Headers();
  expect(await verifyCsrf()).toBe(false);

  const forged = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;
  mockRequestHeaders = new Headers({ "x-csrf-token": forged });
  expect(await verifyCsrf()).toBe(false);

  mockCookieValues.set(cookieName, forged);
  expect(await verifyCsrf()).toBe(false);
});

test("rejects missing, revoked and expired sessions", async () => {
  expect(await getSessionUserId()).toBeNull();

  mockCookieValues.set(SESSION_COOKIE, "opaque-session-token");
  prisma.session.findUnique.mockResolvedValue({
    userId: "customer-1",
    revoked: true,
    expiresAt: new Date(Date.now() + 60_000),
    lastRotatedAt: new Date(),
  });
  expect(await getSessionUserId()).toBeNull();

  prisma.session.findUnique.mockResolvedValue({
    userId: "customer-1",
    revoked: false,
    expiresAt: new Date(Date.now() - 60_000),
    lastRotatedAt: new Date(),
  });
  expect(await getSessionUserId()).toBeNull();

  prisma.session.findUnique.mockResolvedValue({
    userId: "customer-1",
    revoked: false,
    expiresAt: new Date(Date.now() + 60_000),
    lastRotatedAt: new Date(),
  });
  expect(await getSessionUserId()).toBe("customer-1");
});

test("an eligible session rotates only on a cookie-writing route and retains its expiry", async () => {
  const oldToken = "opaque-session-token";
  const expiresAt = new Date(Date.now() + 60_000);
  mockCookieValues.set(SESSION_COOKIE, oldToken);
  prisma.session.findUnique.mockResolvedValue({
    id: "session-1", userId: "customer-1", revoked: false,
    expiresAt, lastRotatedAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
  });
  prisma.session.updateMany.mockResolvedValue({ count: 1 });
  expect(await getSessionUserId()).toBe("customer-1");
  expect(prisma.session.updateMany).not.toHaveBeenCalled();

  expect(await getSessionUserId({ rotate: true })).toBe("customer-1");
  const nextToken = mockCookieValues.get(SESSION_COOKIE);
  expect(nextToken).not.toBe(oldToken);
  expect(prisma.session.updateMany).toHaveBeenCalledWith({
    where: {
      id: "session-1", tokenHash: sha256(oldToken), revoked: false,
      expiresAt: { gt: expect.any(Date) },
    },
    data: { tokenHash: sha256(nextToken), lastRotatedAt: expect.any(Date) },
  });
});

test("a concurrent rotation or revocation prevents issuing a second cookie", async () => {
  const oldToken = "opaque-session-token";
  mockCookieValues.set(SESSION_COOKIE, oldToken);
  prisma.session.findUnique.mockResolvedValue({
    id: "session-1", userId: "customer-1", revoked: false,
    expiresAt: new Date(Date.now() + 60_000), lastRotatedAt: new Date(0),
  });
  prisma.session.updateMany.mockResolvedValue({ count: 0 });
  expect(await getSessionUserId({ rotate: true })).toBeNull();
  expect(mockCookieValues.get(SESSION_COOKIE)).toBe(oldToken);
});

test("logout revokes by the authenticated session ID even if its token rotates after lookup", async () => {
  mockCookieValues.set(SESSION_COOKIE, "opaque-session-token");
  prisma.session.findUnique.mockResolvedValue({ id: "session-1" });
  prisma.session.updateMany.mockResolvedValue({ count: 1 });
  await revokeSession();
  expect(prisma.session.updateMany).toHaveBeenCalledWith({
    where: { id: "session-1" }, data: { revoked: true },
  });
  expect(mockCookieValues.get(SESSION_COOKIE)).toBe("");
});
