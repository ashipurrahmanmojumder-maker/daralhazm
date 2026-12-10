import webpush from "web-push";
import { createECDH } from "node:crypto";

export function getWebPush() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();
  const subjectUrl = subject && URL.canParse(subject) ? new URL(subject) : null;
  const validSubject = subject && (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(subject) ||
    (subjectUrl?.protocol === "https:" && !subjectUrl.username && !subjectUrl.password));
  if (!publicKey || !/^[A-Za-z0-9_-]{87}$/.test(publicKey) ||
    !privateKey || !/^[A-Za-z0-9_-]{43}$/.test(privateKey) || !validSubject) {
    throw new Error("Web push unavailable");
  }
  try {
    const key = createECDH("prime256v1");
    key.setPrivateKey(Buffer.from(privateKey, "base64url"));
    if (!key.getPublicKey().equals(Buffer.from(publicKey, "base64url"))) throw new Error();
    webpush.setVapidDetails(subject, publicKey, privateKey);
  } catch {
    throw new Error("Web push unavailable");
  }
  return webpush;
}
