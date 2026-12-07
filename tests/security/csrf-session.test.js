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
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

import { prisma } from "@/src/lib/db";
import { issueCsrf, verifyCsrf } from "@/src/lib/csrf";
import { getSessionUserId } from "@/src/lib/session";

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

  mockRequestHeaders = new Headers({ "x-csrf-token": `${token.slice(0, -1)}A` });
  expect(await verifyCsrf()).toBe(false);

  mockCookieValues.set(cookieName, `${token.slice(0, -1)}A`);
  expect(await verifyCsrf()).toBe(false);
});

test("rejects missing, revoked and expired sessions", async () => {
  expect(await getSessionUserId()).toBeNull();

  mockCookieValues.set("__host.sid", "opaque-session-token");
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
