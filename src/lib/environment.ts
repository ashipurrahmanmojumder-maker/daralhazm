export function isPlaceholderDatabase() {
  if (process.env.NODE_ENV !== "development") return false;

  const databaseUrl =
    process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || "";

  return (
    databaseUrl.includes("dar_al_hazm_baseline") ||
    databaseUrl.includes("localhost.invalid")
  );
}

export function isPlaceholderRedis() {
  if (process.env.NODE_ENV !== "development") return false;

  return (
    process.env.UPSTASH_REDIS_REST_URL === "https://localhost.invalid" ||
    process.env.UPSTASH_REDIS_REST_TOKEN === "placeholder"
  );
}
