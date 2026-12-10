import { timingSafeEqual } from "node:crypto";
import { paymentLifecycleEnabled } from "@/src/lib/order-lifecycle";
import { getStripe } from "@/src/lib/stripe";
import { processPaymentJobs } from "@/src/lib/payment-jobs";
import { processOrderEmails } from "@/src/lib/order-email-jobs";

export async function POST(request: Request) {
  const url = new URL(request.url);
  const key = process.env.PAYMENT_LIFECYCLE_WORKER_KEY;
  if (!paymentLifecycleEnabled() || !["127.0.0.1", "localhost"].includes(url.hostname) || !key || key.length < 32) {
    return Response.json({ error: "Worker unavailable" }, { status: 503 });
  }
  const expected = Buffer.from(`Bearer ${key}`);
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  if (supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const { job, orderIds } = await request.json();
    if (job === "email-fixtures") {
      if (!Array.isArray(orderIds) || orderIds.some(id => typeof id !== "string")) {
        return Response.json({ error: "Fixture order IDs are required" }, { status: 400 });
      }
      return Response.json(await processOrderEmails(orderIds));
    }
    if (job === "email") return Response.json(await processOrderEmails());
    if (job !== "reconcile" && job !== "submit-refunds") return Response.json({ error: "Unknown job" }, { status: 400 });
    if (job === "submit-refunds" && process.env.STRIPE_LIFECYCLE_REFUNDS_ENABLED !== "true") {
      return Response.json({ error: "Refund submission is disabled" }, { status: 503 });
    }
    const stripe = getStripe();
    if (!stripe) return Response.json({ error: "Stripe sandbox unavailable" }, { status: 503 });
    return Response.json(await processPaymentJobs(stripe, job === "submit-refunds"));
  } catch {
    return Response.json({ error: "Worker pass failed" }, { status: 503 });
  }
}
