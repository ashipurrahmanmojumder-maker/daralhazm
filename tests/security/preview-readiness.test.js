jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/src/lib/db", () => ({ prisma: { product: { findFirst: jest.fn() } } }));

import { GET } from "@/src/app/api/preview/catalog-readiness/route";
import { storefrontMetadataBase } from "@/src/i18n/metadata-origin";
import { prisma } from "@/src/lib/db";

const originalEnv = process.env;

afterEach(() => {
  process.env = originalEnv;
  jest.restoreAllMocks();
  prisma.product.findFirst.mockReset();
});

test("hosted Preview metadata uses its Vercel HTTPS origin despite stale application variables", () => {
  expect(storefrontMetadataBase({
    VERCEL_ENV: "preview",
    VERCEL_URL: "approved-preview.vercel.app",
    NEXT_PUBLIC_URL: "http://localhost:3000",
  }).origin).toBe("https://approved-preview.vercel.app");
  expect(() => storefrontMetadataBase({
    VERCEL_ENV: "preview",
    VERCEL_URL: "approved-preview.vercel.app@other.example",
  })).toThrow("Vercel Preview hostname unavailable");
});

test("Preview catalog readiness distinguishes an empty catalog from a database failure", async () => {
  process.env = { ...originalEnv, VERCEL_ENV: "preview" };
  const stderr = jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  prisma.product.findFirst.mockResolvedValueOnce(null).mockRejectedValueOnce({
    code: "DB_BINDING_MISMATCH",
    message: "private database detail",
  });

  const ready = await GET();
  expect(ready.status).toBe(200);
  expect(await ready.json()).toEqual({ status: "ready" });
  expect(ready.headers.get("Cache-Control")).toBe("private, no-store");

  const unavailable = await GET();
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toEqual({ status: "unavailable" });
  expect(unavailable.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  expect(stderr.mock.calls).toEqual([["[storefront-read] public-catalog failed (DB_BINDING_MISMATCH)\n"]]);
});

test("catalog readiness does not access a database outside Preview", async () => {
  process.env = { ...originalEnv, VERCEL_ENV: "production" };
  expect((await GET()).status).toBe(404);
  expect(prisma.product.findFirst).not.toHaveBeenCalled();
});
