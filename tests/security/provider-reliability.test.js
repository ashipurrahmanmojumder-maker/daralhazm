import { createECDH } from "node:crypto";
import { Resend } from "resend";
import webpush from "web-push";
import { isEmailConfigured, sendMail, sendOrderConfirmationEmail } from "@/src/lib/email";
import { getWebPush } from "@/src/lib/webpush";

jest.mock("resend", () => ({ Resend: jest.fn() }));
jest.mock("web-push", () => ({ setVapidDetails: jest.fn() }));

const names = [
  "RESEND_API_KEY", "RESEND_FROM_EMAIL", "NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT",
  "NODE_ENV", "VERCEL", "VERCEL_ENV", "CI",
];
const saved = Object.fromEntries(names.map((key) => [key, process.env[key]]));
const send = jest.fn();
const email = { to: "customer@example.test", subject: "Order received", html: "<p>Thank you</p>" };
const success = { data: { id: "mock-message" }, error: null };

beforeEach(() => {
  for (const key of names) delete process.env[key];
  process.env.RESEND_API_KEY = ["re", "a".repeat(20)].join("_");
  process.env.RESEND_FROM_EMAIL = "orders@perfume.example.test";
  Resend.mockImplementation(() => ({ emails: { send } }));
});
afterEach(() => {
  for (const key of names) {
    if (saved[key] !== undefined) process.env[key] = saved[key];
    else delete process.env[key];
  }
});

test("a transient confirmation error retries once with the same provider key and payload", async () => {
  send.mockResolvedValueOnce({ error: { name: "internal_server_error" } }).mockResolvedValueOnce(success);
  await expect(sendMail(email, "order-confirmation/order-1")).resolves.toEqual(success);
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[0]).toEqual(send.mock.calls[1]);
});

test("a permanent email failure is sanitized and never retried", async () => {
  send.mockResolvedValueOnce({ error: { name: "invalid_from_address", message: "private provider details" } });
  await expect(sendMail(email, "order-confirmation/order-1")).rejects.toThrow("Email delivery failed");
  expect(send).toHaveBeenCalledTimes(1);
});

test("unavailable email skips the provider constructor", async () => {
  process.env.RESEND_API_KEY = "audit-placeholder";
  expect(isEmailConfigured()).toBe(false);
  await expect(sendMail(email)).rejects.toThrow("Email service unavailable");
  expect(Resend).not.toHaveBeenCalled();
});

test.each([
  { NODE_ENV: "production" },
  { NODE_ENV: "development", VERCEL_ENV: "preview" },
  { NODE_ENV: "development", CI: "true" },
])("rejects the sandbox sender in %j before calling Resend", async environment => {
  Object.assign(process.env, environment, { RESEND_FROM_EMAIL: "onboarding@RESEND.DEV" });
  expect(isEmailConfigured()).toBe(false);
  await expect(sendMail(email)).rejects.toThrow("Email service unavailable");
  expect(send).not.toHaveBeenCalled();
});

test("allows the sandbox sender only in guarded local development", async () => {
  process.env.NODE_ENV = "development";
  process.env.RESEND_FROM_EMAIL = "onboarding@resend.dev";
  send.mockResolvedValueOnce(success);
  await expect(sendMail(email)).resolves.toEqual(success);
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ from: "onboarding@resend.dev" }), undefined);
});

test("order confirmation escapes stored text and sets a stable provider key", async () => {
  send.mockResolvedValueOnce(success);
  await sendOrderConfirmationEmail({
    id: "order-1", totalAmount: 22, paymentMethod: "COD", address: "1 < 2", city: "Dubai",
    createdAt: new Date("2026-12-07T09:00:00Z"),
    items: [{ product: { name: "Oud & Amber" }, price: 22, quantity: 1 }],
  }, { email: email.to, firstName: "Guest & Co" });
  expect(send).toHaveBeenCalledWith(expect.objectContaining({
    html: expect.stringContaining("Guest &amp; Co"),
  }), { idempotencyKey: "order-confirmation/order-1" });
  expect(send.mock.calls[0][0].html).toContain("Oud &amp; Amber");
});

test("VAPID setup rejects a mismatched P-256 pair and accepts a matching one", () => {
  const first = createECDH("prime256v1");
  const second = createECDH("prime256v1");
  first.generateKeys();
  second.generateKeys();
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = first.getPublicKey().toString("base64url");
  process.env.VAPID_PRIVATE_KEY = second.getPrivateKey().toString("hex").padStart(64, "0");
  process.env.VAPID_PRIVATE_KEY = Buffer.from(process.env.VAPID_PRIVATE_KEY, "hex").toString("base64url");
  process.env.VAPID_SUBJECT = "mailto:admin@perfume.example.test";
  expect(() => getWebPush()).toThrow("Web push unavailable");
  expect(webpush.setVapidDetails).not.toHaveBeenCalled();
  process.env.VAPID_PRIVATE_KEY = Buffer.from(first.getPrivateKey().toString("hex").padStart(64, "0"), "hex").toString("base64url");
  expect(getWebPush()).toBe(webpush);
  expect(webpush.setVapidDetails).toHaveBeenCalledTimes(1);
});
