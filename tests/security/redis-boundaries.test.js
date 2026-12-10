import { redis } from "@/src/lib/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { rateLimit } from "@/src/lib/ratelimit";
import { catalogKeys, invalidateProducts, readCatalog } from "@/src/lib/catalog-cache";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/src/lib/redis", () => ({
  redis: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
}));
jest.mock("@upstash/ratelimit", () => ({
  Ratelimit: Object.assign(jest.fn(), { slidingWindow: jest.fn() }),
}));

test("catalog reuses a warm result and invalidates all list variants in one command", async () => {
  const values = new Map();
  redis.get.mockImplementation(async key => values.get(key) ?? null);
  redis.set.mockImplementation(async (key, value) => values.set(key, value));
  redis.del.mockImplementation(async (...keys) => keys.forEach(key => values.delete(key)));
  const load = jest.fn().mockResolvedValueOnce([{ price: 120, quantity: 6 }])
    .mockResolvedValueOnce([{ price: 135, quantity: 9 }]);

  await expect(readCatalog(catalogKeys.products, 30, load)).resolves.toEqual([{ price: 120, quantity: 6 }]);
  await readCatalog(catalogKeys.products, 30, load);
  expect(load).toHaveBeenCalledTimes(1);
  expect(redis.set).toHaveBeenCalledWith(catalogKeys.products, [{ price: 120, quantity: 6 }], { ex: 30 });

  await invalidateProducts();
  expect(redis.del).toHaveBeenCalledTimes(1);
  expect(redis.del).toHaveBeenCalledWith(catalogKeys.products, catalogKeys.featured, catalogKeys.standard);
  await expect(readCatalog(catalogKeys.products, 30, load)).resolves.toEqual([{ price: 135, quantity: 9 }]);
});

test("catalog returns a fresh database result if both cache operations fail", async () => {
  redis.get.mockRejectedValueOnce(new Error("provider down"));
  redis.set.mockRejectedValueOnce(new Error("provider down"));
  await expect(readCatalog(catalogKeys.categories, 120, async () => [])).resolves.toEqual([]);
});

test("limiter reuses a policy, hashes identifiers and fails closed on provider errors", async () => {
  const limit = jest.fn()
    .mockResolvedValueOnce({ success: true })
    .mockResolvedValueOnce({ success: true, reason: "timeout" })
    .mockRejectedValueOnce(new Error("provider down"));
  Ratelimit.mockImplementation(() => ({ limit }));

  await expect(rateLimit("login:192.0.2.15", 5, "1 m")).resolves.toBe(true);
  await expect(rateLimit("login:192.0.2.15", 5, "1 m")).resolves.toBe(false);
  await expect(rateLimit("login:192.0.2.15", 5, "1 m")).rejects.toThrow("provider down");
  expect(Ratelimit).toHaveBeenCalledTimes(1);
  expect(Ratelimit).toHaveBeenCalledWith(expect.objectContaining({ timeout: 0 }));
  expect(limit).toHaveBeenCalledWith(expect.stringMatching(/^[a-f0-9]{64}$/));
});
