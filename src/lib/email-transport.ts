import { Resend } from 'resend';
import { setTimeout as delay } from "node:timers/promises";

function getEmailConfig() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!key || !/^re_[a-zA-Z0-9_]{16,}$/.test(key) || /placeholder|example/i.test(key)) {
    return null;
  }
  if (!from || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(from) ||
    /placeholder|example\.(com|org|net)/i.test(from)) return null;
  const domain = from.split("@")[1].toLowerCase();
  if ((domain === "resend.dev" || domain.endsWith(".resend.dev")) &&
    (process.env.NODE_ENV !== "development" || process.env.VERCEL || process.env.VERCEL_ENV || process.env.CI)) {
    return null;
  }
  return { key, from };
}

export function isEmailConfigured() {
  return getEmailConfig() !== null;
}

const retryableEmailErrors = new Set([
  "application_error", "internal_server_error", "rate_limit_exceeded", "concurrent_idempotent_requests",
]);

export async function sendMail(
  { to, subject, html, text }: { to: string; subject: string; html: string; text?: string },
  idempotencyKey?: string,
) {
  const config = getEmailConfig();
  if (!config) throw new Error("Email service unavailable");
  const emails = new Resend(config.key).emails;
  const payload = { from: config.from, to: [to], subject, html, ...(text === undefined ? {} : { text }) };
  const options = idempotencyKey ? { idempotencyKey } : undefined;
  const request = () => emails.send(payload, options).catch(() => null);
  let result = await request();
  if (idempotencyKey && (!result || (result.error && retryableEmailErrors.has(result.error.name)))) {
    await delay(300);
    result = await request();
  }
  if (!result?.data?.id || result.error) throw new Error("Email delivery failed");
  return result;
}
