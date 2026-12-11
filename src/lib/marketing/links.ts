import { createHash, randomBytes } from "node:crypto";

export function marketingToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, digest: marketingTokenDigest(token)! };
}

export function marketingTokenDigest(token: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? createHash("sha256").update(token).digest("hex") : null;
}

export function marketingLinks(origin: string, token: string, purpose: "unsubscribe" | "cart") {
  if (!URL.canParse(origin) || new URL(origin).origin !== origin || !origin.startsWith("https://") ||
      !marketingTokenDigest(token)) throw new Error("Invalid marketing link");
  const url = new URL(purpose === "unsubscribe" ? "/email/unsubscribe" : "/cart/recovery", origin);
  url.searchParams.set("token", token);
  return url.href;
}
