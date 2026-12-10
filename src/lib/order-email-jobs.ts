import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import type { EmailOutbox } from "@prisma/client";
import { prisma } from "@/src/lib/db";
import { isEmailConfigured, sendMail } from "@/src/lib/email-transport";
import { orderEmail } from "@/src/lib/transactional-email";
import { retryJobAt } from "@/src/lib/payment-jobs";

type Snapshot = { to: string; subject: string; html: string; text: string };

export function encryptOrderEmail(key: Buffer, value: Snapshot, context: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(context));
  const content = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), content]);
}

export function decryptOrderEmail(key: Buffer, value: Uint8Array, context: string): Snapshot {
  const bytes = Buffer.from(value);
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8"));
}

async function materialize(job: EmailOutbox): Promise<Snapshot> {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: job.orderId }, include: { items: { orderBy: { id: "asc" }, include: { product: true } } },
  });
  const locale = job.locale === "ar" ? "ar" : "en";
  if (job.templateVersion !== 1) throw Error("Unknown email template version");
  const base = { id: order.id, name: order.firstName, amount: order.totalAmount };
  if (job.eventType === "refunded") {
    const refund = await prisma.paymentRefund.findFirstOrThrow({
      where: { id: job.logicalEventKey.split("/").at(-1), state: "SUCCEEDED", attempt: { orderId: order.id } },
    });
    return { to: order.email, ...orderEmail("refunded", { ...base, amount: refund.amountMinor / 100 }, locale) };
  }
  if (job.eventType !== "received" && job.eventType !== "paid" && job.eventType !== "cancelled") throw Error("Unknown email event");
  const items = order.items.map(item => ({ name: item.product.name, quantity: item.quantity, price: item.price }));
  return { to: order.email, ...orderEmail(job.eventType, { ...base, items }, locale) };
}

export function outboxMayRetry(createdAt: Date, attempts: number, now = Date.now()) {
  return attempts < 8 && now - createdAt.getTime() < 20 * 3600_000;
}

export async function processOrderEmails(mockOrderIds?: string[]) {
  const raw = process.env.PAYMENT_OUTBOX_ENCRYPTION_KEY;
  const realEmail = process.env.STRIPE_LIFECYCLE_EMAIL_ENABLED === "true";
  if (!raw || !/^[a-f0-9]{64}$/i.test(raw) ||
      (mockOrderIds ? realEmail || !mockOrderIds.length || mockOrderIds.length > 4 ||
        mockOrderIds.some(id => !/^[a-f0-9]{32}$/.test(id)) : !realEmail || !isEmailConfigured())) {
    throw Error("Email processing is disabled or unconfigured");
  }
  const key = Buffer.from(raw, "hex");
  const now = new Date();
  const due = { OR: [{ state: "PENDING" as const, nextAttemptAt: { lte: now } }, { state: "RUNNING" as const, leaseUntil: { lte: now } }] };
  const scope = mockOrderIds ? { orderId: { in: mockOrderIds }, order: { specialInstructions: "DEPLOY-15H synthetic lifecycle fixture" } } : {};
  const jobs = await prisma.emailOutbox.findMany({ where: { ...due, ...scope }, orderBy: { nextAttemptAt: "asc" }, take: 10 });
  let accepted = 0;
  for (const job of jobs) {
    const leaseToken = randomUUID();
    const guard = { id: job.id, leaseToken };
    const claim = await prisma.emailOutbox.updateMany({
      where: { id: job.id, attempts: job.attempts, ...due, ...scope },
      data: { state: "RUNNING", leaseToken, leaseUntil: new Date(Date.now() + 120_000), attempts: { increment: 1 } },
    });
    if (!claim.count) continue;
    try {
      if (!outboxMayRetry(job.createdAt, job.attempts)) throw Error("Retry budget exhausted");
      const snapshot = job.encryptedSnapshot ? decryptOrderEmail(key, job.encryptedSnapshot, job.logicalEventKey) : await materialize(job);
      if (!job.encryptedSnapshot) {
        const saved = await prisma.emailOutbox.updateMany({
          where: guard, data: { encryptedSnapshot: Uint8Array.from(encryptOrderEmail(key, snapshot, job.logicalEventKey)) },
        });
        if (!saved.count) continue;
      }
      const providerMessageId = mockOrderIds ? `mock-deploy15h/${job.id}` :
        (await sendMail(snapshot, `payment-outbox/${job.id}`)).data.id;
      const marked = await prisma.emailOutbox.updateMany({
        where: guard, data: { state: "COMPLETED", providerMessageId, acceptedAt: new Date(),
          leaseToken: null, leaseUntil: null, encryptedSnapshot: null, lastErrorCode: null },
      });
      accepted += marked.count;
    } catch {
      const retry = outboxMayRetry(job.createdAt, job.attempts + 1);
      await prisma.emailOutbox.updateMany({
        where: guard, data: { state: retry ? "PENDING" : "DEAD", nextAttemptAt: retryJobAt(job.attempts),
          leaseToken: null, leaseUntil: null, lastErrorCode: retry ? "DELIVERY_RETRY" : "NEEDS_REVIEW" },
      });
    }
  }
  return { examined: jobs.length, accepted, mockDelivery: Boolean(mockOrderIds) };
}
