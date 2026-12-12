import "server-only";

type StorefrontRead = "metadata" | "footer" | "home-catalog" | "public-catalog";

function failureReason(error: unknown): string {
  const safeCodes = /^(?:P\d{4}|28P01|DB_BINDING_(?:MISSING|MISMATCH|URL|PROTOCOL|HOST|DATABASE|TLS)|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|UND_ERR_CONNECT_TIMEOUT)$/;
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    const failure = current as { code?: unknown; cause?: unknown; error?: unknown; type?: unknown; constructor?: { name?: string } };
    if (typeof failure.code === "string" && safeCodes.test(failure.code)) return failure.code;
    if (failure.constructor?.name === "ErrorEvent" && failure.type === "error") {
      const nested = failure.error;
      const code = nested && typeof nested === "object" && "code" in nested ? nested.code : undefined;
      return typeof code === "string" && safeCodes.test(code) ? code : "websocket-error";
    }
    current = failure.cause;
  }
  return "unclassified";
}

export async function readOptionalStorefrontContent<T>(area: StorefrontRead, read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    console.warn(`[storefront-read] Optional ${area} read failed (${failureReason(error)}). Using defaults.`);
    return null;
  }
}

export async function readRequiredStorefrontContent<T>(area: StorefrontRead, read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    process.stderr.write(`[storefront-read] ${area} failed (${failureReason(error)})\n`);
    throw new Error("The fragrance catalog couldn’t load.");
  }
}
