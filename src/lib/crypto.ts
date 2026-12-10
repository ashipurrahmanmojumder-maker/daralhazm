import { randomBytes, randomInt, createHash, createHmac, timingSafeEqual } from 'crypto';

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url'); // send to user (cookie/link)
}
export function sha256(input: string) {
  return createHash('sha256').update(input).digest('base64url'); // store in DB
}
export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a), bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

// Generate a 6-digit numeric code for password reset
export function generateResetCode(): string {
  const code = randomInt(100000, 1000000).toString();
  return code;
}

export function digestResetCode(userId: string, code: string) {
  const secret = process.env.CSRF_COOKIE_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("Reset code protection unavailable");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["password-reset", userId, code]))
    .digest("base64url");
}
