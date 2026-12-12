import "server-only";
import Redis from "ioredis";
import { randomUUID } from "node:crypto";

const unavailable = () => new Error("Preview Valkey service unavailable");
const prefix = "daralhazm:preview:v1";
let client: Redis | undefined;
let connecting: Promise<Redis> | undefined;

function getClient(): Promise<Redis> {
  if (process.env.VERCEL_ENV !== "preview") throw unavailable();
  if (client?.status === "ready") return Promise.resolve(client);
  if (connecting) return connecting;

  const uri = process.env.PREVIEW_VALKEY_URL?.trim().replace(/^valkeys:/, "rediss:");
  if (!uri || !URL.canParse(uri)) throw unavailable();
  const target = new URL(uri);
  if (target.protocol !== "rediss:" || !target.hostname.endsWith(".aivencloud.com") ||
      !target.port || !target.username || !target.password || target.search || target.hash ||
      !["", "/", "/0"].includes(target.pathname)) {
    throw unavailable();
  }

  const next = new Redis(uri, {
    tls: { servername: target.hostname, rejectUnauthorized: true, minVersion: "TLSv1.2" },
    lazyConnect: true,
    connectTimeout: 2000,
    commandTimeout: 2000,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
    autoResendUnfulfilledCommands: false,
    retryStrategy: () => null,
  });
  next.on("error", () => {
    // Driver errors can carry connection details. Callers receive a fixed message.
  });
  connecting = next.connect()
    .then(() => {
      client = next;
      return next;
    })
    .catch(() => {
      next.disconnect();
      throw unavailable();
    })
    .finally(() => { connecting = undefined; });
  return connecting;
}

async function run<T>(command: (connection: Redis) => Promise<T>): Promise<T> {
  try {
    return await command(await getClient());
  } catch {
    throw unavailable();
  }
}

// Valkey time and one atomic script keep the window consistent across instances.
const slidingWindow = `
local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local window = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - window)
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[2]) then return 0 end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], window)
return 1
`;

export async function limitPreviewRequest(identifier: string, limit: number, minutes: number): Promise<boolean> {
  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 60 ||
      !Number.isSafeInteger(limit) || limit < 1 || limit > 1000 || !/^[a-f0-9]{64}$/.test(identifier)) {
    throw unavailable();
  }
  const result = await run(conn => conn.eval(
    slidingWindow, 1, `${prefix}:rl:${limit}:${minutes}:${identifier}`, minutes * 60_000, limit, randomUUID(),
  ));
  if (result !== 0 && result !== 1) throw unavailable();
  return result === 1;
}

const cacheKey = (key: string) => `${prefix}:cache:${key}`;

export const previewCache = {
  async get<T>(key: string): Promise<T | null> {
    const value = await run(conn => conn.get(cacheKey(key)));
    if (value === null) return null;
    try { return JSON.parse(value) as T; }
    catch { return value as T; }
  },

  set(key: string, value: unknown, options?: { ex?: number }) {
    const ttl = options?.ex;
    if (!ttl || !Number.isSafeInteger(ttl) || ttl < 1) throw unavailable();
    const serialized = typeof value === "string" ? value : JSON.stringify(value);
    if (serialized === undefined) throw unavailable();
    return run(conn => conn.set(cacheKey(key), serialized, "EX", ttl));
  },

  del(...keys: string[]) {
    return run(conn => conn.del(...keys.map(cacheKey)));
  },
};
