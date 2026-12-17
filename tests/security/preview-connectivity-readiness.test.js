jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/src/lib/db", () => ({
  prisma: {
    product: { findFirst: jest.fn() },
    user: { findFirst: jest.fn() },
    session: { findFirst: jest.fn() },
  },
}));
jest.mock("@/src/lib/preview-valkey", () => ({ pingPreviewValkey: jest.fn() }));

import { GET } from "@/src/app/api/preview/connectivity-readiness/route";
import { prisma } from "@/src/lib/db";
import { pingPreviewValkey } from "@/src/lib/preview-valkey";

const originalEnv = process.env;
const origin = "https://daralhazm-protected-preview.onrender.com";

beforeEach(() => {
  jest.resetAllMocks();
  process.env = {
    ...originalEnv, APP_DEPLOYMENT_ENV: "preview", NODE_ENV: "production",
    APP_URL: origin, NEXT_PUBLIC_URL: origin, SEO_INDEXING_ENABLED: "false",
    CSRF_COOKIE_SECRET: "synthetic-test-only-secret-32-bytes",
  };
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  prisma.product.findFirst.mockResolvedValue(null);
  prisma.user.findFirst.mockResolvedValue({ id: "private-user-id" });
  prisma.session.findFirst.mockResolvedValue({ id: "private-session-id" });
  pingPreviewValkey.mockResolvedValue(undefined);
});

afterEach(() => { process.env = originalEnv; });

test("returns only generic readiness and uses read-only queries", async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    status: "ready", postgresql: "ready", valkey: "ready", authConfiguration: "ready",
  });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  expect(prisma.product.findFirst).toHaveBeenCalledWith({ where: { status: "active" }, select: { id: true } });
  expect(prisma.user.findFirst).toHaveBeenCalledWith({ select: { id: true } });
  expect(prisma.session.findFirst).toHaveBeenCalledWith({ select: { id: true } });
  expect(pingPreviewValkey).toHaveBeenCalledTimes(1);
});

test.each([
  ["postgresql", () => prisma.product.findFirst.mockRejectedValue(new Error("private database URI"))],
  ["valkey", () => pingPreviewValkey.mockRejectedValue(new Error("private Valkey URI"))],
  ["authConfiguration", () => prisma.session.findFirst.mockRejectedValue(new Error("private session details"))],
  ["authConfiguration", () => { process.env.CSRF_COOKIE_SECRET = "short"; }],
])("fails closed and sanitizes %s failures", async (key, fail) => {
  fail();
  const response = await GET();
  expect(response.status).toBe(503);
  const body = await response.json();
  expect(body).toEqual({ status: "unavailable", postgresql: "ready", valkey: "ready", authConfiguration: "ready", [key]: "unavailable" });
  expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
});

test.each([
  { APP_DEPLOYMENT_ENV: "production" }, { APP_DEPLOYMENT_ENV: "development" },
  { APP_DEPLOYMENT_ENV: "" }, { VERCEL_ENV: "preview" }, { VERCEL: "1" },
  { APP_URL: "https://other.invalid" }, { NEXT_PUBLIC_URL: "https://other.invalid" },
  { SEO_INDEXING_ENABLED: "true" }, { NODE_ENV: "test" },
])("denies out-of-scope environment without service calls", async override => {
  Object.assign(process.env, override);
  const response = await GET();
  expect(response.status).toBe(404);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(prisma.product.findFirst).not.toHaveBeenCalled();
  expect(prisma.user.findFirst).not.toHaveBeenCalled();
  expect(prisma.session.findFirst).not.toHaveBeenCalled();
  expect(pingPreviewValkey).not.toHaveBeenCalled();
});
