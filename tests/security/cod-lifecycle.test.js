import { POST } from "@/src/app/api/admin/cod-lifecycle/route";
import { verifyCsrf } from "@/src/lib/csrf";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { rateLimit } from "@/src/lib/ratelimit";
import { prisma } from "@/src/lib/db";
import { invalidateProducts } from "@/src/lib/catalog-cache";
import { previewCodEnabled } from "@/src/lib/preview-cod";
import { applyCod } from "@/src/lib/cod-transition";

jest.mock("@/src/lib/csrf", () => ({ verifyCsrf: jest.fn() }));
jest.mock("@/src/lib/session", () => ({ getSessionUserId: jest.fn() }));
jest.mock("@/src/lib/isAdmin", () => ({ isAdmin: jest.fn() }));
jest.mock("@/src/lib/ratelimit", () => ({ rateLimit: jest.fn() }));
jest.mock("@/src/lib/db", () => ({ prisma: { $transaction: jest.fn(), order: { findUnique: jest.fn() } } }));
jest.mock("@/src/lib/catalog-cache", () => ({ invalidateProducts: jest.fn() }));
jest.mock("@/src/lib/preview-cod", () => ({ previewCodEnabled: jest.fn() }));
jest.mock("@/src/lib/cod-transition", () => ({ applyCod: jest.fn() }));

const inspect = { action: "inspect", orderId: "fixture" };
const cancel = { ...inspect, action: "CANCELLED", confirmed: true, reason: "Duplicate",
  expected: "PENDING", legacyVerified: false, requestKey: "733f85a9-8126-4248-9aec-346968e59b91" };
const post = body => POST(new Request("https://example.invalid/api/admin/cod-lifecycle", {
  method: "POST", body: JSON.stringify(body),
}));

beforeEach(() => {
  verifyCsrf.mockResolvedValue(true);
  getSessionUserId.mockResolvedValue("verified-admin");
  isAdmin.mockResolvedValue({ role: "ADMIN" });
  previewCodEnabled.mockReturnValue(true);
  rateLimit.mockResolvedValue(true);
  prisma.$transaction.mockImplementation(fn => fn("transaction"));
});

test.each([
  ["csrf", () => verifyCsrf.mockResolvedValue(false), 403],
  ["anonymous", () => getSessionUserId.mockResolvedValue(null), 401],
  ["unverified or customer", () => isAdmin.mockResolvedValue({ role: "USER" }), 403],
  ["throttled", () => rateLimit.mockResolvedValue(false), 429],
])("blocks history and mutations for %s", async (_, arrange, code) => {
  arrange();
  for (const input of [inspect, cancel]) expect((await post(input)).status).toBe(code);
  expect(prisma.$transaction).not.toHaveBeenCalled();
  expect(prisma.order.findUnique).not.toHaveBeenCalled();
});

test("disabled controls reveal no history or mutations", async () => {
  previewCodEnabled.mockReturnValue(false);
  expect(await (await post(inspect)).json()).toEqual({ enabled: false });
  expect((await post(cancel)).status).toBe(403);
  expect(prisma.$transaction).not.toHaveBeenCalled();
  expect(prisma.order.findUnique).not.toHaveBeenCalled();
});

test.each([{ confirmed: false }, { operatorId: "spoof" }, { reason: " " }, { action: "cancel-stripe" },
  { action: "COLLECT", receivedMinor: 1.01 }, { requestKey: "invalid" }])("rejects unsafe input %j", async change => {
  expect((await post({ ...cancel, ...change })).status).toBe(400);
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test("admin history is private and excludes inventory records", async () => {
  prisma.order.findUnique.mockResolvedValue({ items: [{ inventoryReservation: null }], codEvents: [] });
  const response = await post(inspect);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(await response.json()).toEqual({ enabled: true, legacy: true, events: [] });
});

test("uses session actor, invalidates only after committed cancellation", async () => {
  applyCod.mockResolvedValueOnce(null).mockRejectedValueOnce(Error("conflict")).mockResolvedValueOnce("CANCELLED");
  expect((await post(cancel)).status).toBe(409);
  expect((await post(cancel)).status).toBe(503);
  expect(invalidateProducts).not.toHaveBeenCalled();
  expect((await post(cancel)).status).toBe(200);
  expect(applyCod).toHaveBeenCalledWith("transaction", "verified-admin", cancel);
  expect(invalidateProducts).toHaveBeenCalledTimes(1);
});

test("zero receipt passes strict validation and duplicate submissions return conflict", async () => {
  const input = { ...inspect, action: "COLLECT", confirmed: true, expected: "DELIVERED",
    courierReference: "Delivery", requestKey: cancel.requestKey, receivedMinor: 0 };
  applyCod.mockResolvedValueOnce("VERIFIED").mockResolvedValueOnce(null);
  expect((await post(input)).status).toBe(200);
  expect(applyCod).toHaveBeenCalledWith("transaction", "verified-admin", input);
  expect((await post({ ...input, requestKey: "7d43d2e5-103b-4b88-b7ac-fb3fb4ff78d2" })).status).toBe(409);
  for (const correctionReason of [" ", "x", "x".repeat(241)]) {
    expect((await post({ ...input, correctionReason })).status).toBe(400);
  }
  expect(applyCod).toHaveBeenCalledTimes(2);
});
