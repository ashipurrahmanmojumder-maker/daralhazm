import "server-only";
import { deploymentEnvironment } from "./deployment-environment.mjs";
import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "./redis";
import { limitPreviewRequest } from "./preview-valkey";
import { isPlaceholderDatabase, isPlaceholderRedis } from "./environment";
export function createRateLimiter(
  limit: number,
  duration: `${number} s` | `${number} m` | `${number} h`
) {
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, duration),
    prefix: "daralhazm:rl:v1",
    timeout: 0,
    ephemeralCache: false,
  });
}

const limiters = new Map<string, Ratelimit>();
export async function rateLimit(
  key: string,
  limit: number = 5,
  duration: `${number} m` = "5 m"
) {
  const identifier = createHash("sha256").update(key).digest("hex");
  if (deploymentEnvironment() === "preview") {
    return limitPreviewRequest(identifier, limit, Number(duration.split(" ")[0]));
  }

  if (isPlaceholderRedis()) {
    if (isPlaceholderDatabase()) return true;
    throw new Error("Rate limiting service unavailable");
  }

  const policy = `${limit}:${duration}`;
  let limiter = limiters.get(policy);
  if (!limiter) {
    limiter = createRateLimiter(limit, duration);
    limiters.set(policy, limiter);
  }
  const result = await limiter.limit(identifier);
  return result.success && result.reason !== "timeout";
}
