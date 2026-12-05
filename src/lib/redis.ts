import { Redis } from "@upstash/redis";
import { isPlaceholderRedis } from "./environment";

const localCache = new Map<string, string>();

export const redis = isPlaceholderRedis()
  ? ({
      get: async (key: string) => localCache.get(key) ?? null,
      set: async (key: string, value: string) => {
        localCache.set(key, value);
        return "OK";
      },
      del: async (...keys: string[]) => {
        for (const key of keys) localCache.delete(key);
        return keys.length;
      },
    } as unknown as Redis)
  : Redis.fromEnv();

// export async function publishNotification(notification: any) {
//   console.log("Publishing to Redis:", notification); // ✅ debug
//   await redis.publish("NEW_NOTIFICATION", JSON.stringify(notification));
// }
