jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("ioredis", () => jest.fn());

const env = process.env;
const validUri = "valkeys://demo:fixture@example-valkey.aivencloud.com:21483";
let client, Driver, adapter;

beforeEach(() => {
  jest.resetModules();
  process.env = { ...env, VERCEL_ENV: "preview", PREVIEW_VALKEY_URL: validUri };
  Driver = require("ioredis");
  Driver.mockReset();
  client = {
    status: "ready",
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
    eval: jest.fn().mockResolvedValue(1),
    ping: jest.fn().mockResolvedValue("PONG"),
    get: jest.fn(),
    set: jest.fn().mockResolvedValue("OK"),
    del: jest.fn().mockResolvedValue(2),
    on: jest.fn(),
  };
  Driver.mockImplementation(() => client);
  adapter = require("@/src/lib/preview-valkey");
});

afterEach(() => { process.env = env; });

test.each([
  { VERCEL_ENV: "production" },
  { PREVIEW_VALKEY_URL: "" },
  { PREVIEW_VALKEY_URL: "redis://demo:fixture@example-valkey.aivencloud.com:21483" },
  { PREVIEW_VALKEY_URL: "rediss://demo:fixture@outside.example.test:21483" },
  { PREVIEW_VALKEY_URL: validUri + "?tls=false" },
])("rejects absent, insecure, or out-of-scope Valkey bindings", async overrides => {
  Object.assign(process.env, overrides);
  await expect(adapter.limitPreviewRequest("a".repeat(64), 5, 1)).rejects.toThrow("Preview Valkey service unavailable");
  expect(Driver).not.toHaveBeenCalled();
});

test("concurrent requests use one reusable TLS client and one atomic command per decision", async () => {
  client.eval.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
  const identifier = "a".repeat(64);
  await expect(Promise.all([
    adapter.limitPreviewRequest(identifier, 5, 1),
    adapter.limitPreviewRequest(identifier, 5, 1),
  ])).resolves.toEqual([true, false]);
  expect(Driver).toHaveBeenCalledTimes(1);
  expect(Driver).toHaveBeenCalledWith(validUri.replace("valkeys:", "rediss:"), expect.objectContaining({
    tls: expect.objectContaining({ rejectUnauthorized: true, minVersion: "TLSv1.2" }),
    enableOfflineQueue: false, commandTimeout: 2000, maxRetriesPerRequest: 0,
  }));
  const [first, second] = client.eval.mock.calls;
  expect(first.slice(0, 5)).toEqual([expect.stringContaining("ZREMRANGEBYSCORE"), 1,
    "daralhazm:preview:v1:rl:5:1:" + identifier, 60000, 5]);
  expect(first[0]).toContain("redis.call('TIME')");
  expect(first[0]).toContain("redis.call('PEXPIRE'");
  expect(first[5]).not.toBe(second[5]);
});

test("fails closed with a sanitized message for timeouts and invalid responses", async () => {
  client.eval.mockRejectedValueOnce(new Error("fixture private details")).mockResolvedValueOnce(null);
  for (let i = 0; i < 2; i++) {
    await expect(adapter.limitPreviewRequest("b".repeat(64), 5, 1)).rejects.toThrow("Preview Valkey service unavailable");
  }
});

test("cache operations preserve JSON, finite expiry and the isolated prefix", async () => {
  client.get.mockResolvedValueOnce('{"value":7}');
  const { redis } = require("@/src/lib/redis");
  await expect(redis.get("settings")).resolves.toEqual({ value: 7 });
  await redis.set("settings", { value: 7 }, { ex: 30 });
  await redis.del("settings", "listing");
  expect(client.get).toHaveBeenCalledWith("daralhazm:preview:v1:cache:settings");
  expect(client.set).toHaveBeenCalledWith("daralhazm:preview:v1:cache:settings", '{"value":7}', "EX", 30);
  expect(client.del).toHaveBeenCalledWith("daralhazm:preview:v1:cache:settings", "daralhazm:preview:v1:cache:listing");
});

test("the application limiter uses Preview Valkey even when Upstash placeholders are present", async () => {
  process.env.UPSTASH_REDIS_REST_URL = "https://localhost.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN = "placeholder";
  const { rateLimit } = require("@/src/lib/ratelimit");
  const { createHash } = require("node:crypto");
  const identifier = "login:192.0.2.15";
  const hash = createHash("sha256").update(identifier).digest("hex");
  await expect(rateLimit(identifier, 5, "1 m")).resolves.toBe(true);
  expect(client.eval.mock.calls[0][2]).toBe("daralhazm:preview:v1:rl:5:1:" + hash);
});

test("readiness uses PING only and rejects non-PONG responses", async () => {
  await expect(adapter.pingPreviewValkey()).resolves.toBeUndefined();
  expect(client.ping).toHaveBeenCalledTimes(1);
  expect(client.eval).not.toHaveBeenCalled();
  expect(client.set).not.toHaveBeenCalled();
  expect(client.del).not.toHaveBeenCalled();
  client.ping.mockResolvedValueOnce("unexpected").mockRejectedValueOnce(new Error("private URI"));
  await expect(adapter.pingPreviewValkey()).rejects.toThrow("Preview Valkey service unavailable");
  await expect(adapter.pingPreviewValkey()).rejects.toThrow("Preview Valkey service unavailable");
});
