import { deploymentEnvironment } from "./deployment-environment.mjs";
import { Redis } from "@upstash/redis";
import { isPlaceholderRedis } from "./environment";

let redisClient: Redis | undefined;

const previewCache = {
  async get<T>(key: string) {
    return (await import("./preview-valkey")).previewCache.get<T>(key);
  },
  async set(key: string, value: unknown, options?: { ex?: number }) {
    return (await import("./preview-valkey")).previewCache.set(key, value, options);
  },
  async del(...keys: string[]) {
    return (await import("./preview-valkey")).previewCache.del(...keys);
  },
};

export const redis = deploymentEnvironment() === "preview"
  ? previewCache as unknown as Redis
  : isPlaceholderRedis()
  ? ({
      get: async () => null,
      set: async () => "OK",
      del: async () => 0,
    } as unknown as Redis)
  : new Proxy({} as Redis, {
      get(_target, property) {
        const url = process.env.UPSTASH_REDIS_REST_URL;
        const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
        if (!url || !URL.canParse(url) || new URL(url).protocol !== "https:" ||
          !token || token.length < 16 || /placeholder|example|changeme/i.test(token)) {
          throw new Error("Redis service unavailable");
        }
        redisClient ??= new Redis({ url, token, retry: false, signal: () => AbortSignal.timeout(2000) });
        const value = Reflect.get(redisClient, property, redisClient);
        return typeof value === "function" ? value.bind(redisClient) : value;
      },
    });
