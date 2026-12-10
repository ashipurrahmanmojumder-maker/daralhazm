import { z } from "zod";
import { verifyCsrf } from "@/src/lib/csrf";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { rateLimit } from "@/src/lib/ratelimit";
import { getStripe } from "@/src/lib/stripe";
import { prisma } from "@/src/lib/db";
import { paymentLifecycleEnabled } from "@/src/lib/order-lifecycle";
import { recordDurableCod, releaseDurableOrder } from "@/src/lib/durable-order";
import { findSandboxAttempt, reconcileDurableSession } from "@/src/lib/durable-stripe";
import { reconcileDurableRefunds, requestDurableRefund } from "@/src/lib/durable-refund";

const orderId = z.string().min(1).max(128);
const actions = z.discriminatedUnion("action", [
  z.object({ action: z.literal("inspect"), orderId }),
  z.object({ action: z.literal("reconcile-expiry"), orderId }),
  z.object({ action: z.literal("cancel-stripe"), orderId, confirmed: z.literal(true) }),
  z.object({ action: z.literal("reconcile-refund"), orderId }),
  z.object({ action: z.literal("request-refund"), orderId, requestKey: z.string().uuid(), confirmed: z.literal(true),
    amountMinor: z.number().int().min(1).max(99_999_999) }),
  z.object({ action: z.literal("record-cod"), orderId, requestKey: z.string().uuid(),
    collectedMinor: z.number().int().min(0).max(99_999_999), courierReference: z.string().trim().max(120).optional() }),
]);

export async function POST(request: Request) {
  try {
    if (!(await verifyCsrf())) return Response.json({ error: "Request verification failed" }, { status: 403 });
    const actor = await getSessionUserId();
    if (!actor) return Response.json({ error: "Sign in to manage orders" }, { status: 401 });
    if ((await isAdmin(actor)).role !== "ADMIN") return Response.json({ error: "Administrator access required" }, { status: 403 });
    if (!paymentLifecycleEnabled()) return Response.json({ error: "Lifecycle testing is disabled" }, { status: 503 });
    if (!(await rateLimit(`order-lifecycle:${actor}`, 10, "1 m"))) {
      return Response.json({ error: "Too many requests" }, { status: 429 });
    }
    const parsed = actions.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Invalid reconciliation request" }, { status: 400 });
    const input = parsed.data;
    const conflict = () => Response.json({ error: "Order is not eligible for this reconciliation" }, { status: 409 });
    if (input.action === "inspect") {
      const record = await prisma.order.findUnique({
        where: { id: input.orderId },
        select: {
          paymentAttempts: {
            where: { sandbox: true }, take: 5, orderBy: { generation: "desc" },
            select: {
              id: true, state: true, expiresAt: true,
              refunds: { take: 20, orderBy: { createdAt: "desc" }, select: { id: true, state: true, amountMinor: true, createdAt: true } },
            },
          },
          codCollections: {
            take: 20, orderBy: { createdAt: "desc" },
            select: { id: true, state: true, amountMinor: true, collectedAt: true, courierReference: true },
          },
        },
      });
      return record ? Response.json(record, { headers: { "Cache-Control": "private, no-store" } }) : conflict();
    }
    if (input.action === "record-cod") {
      const state = await recordDurableCod(input.orderId, actor, input.requestKey, input.collectedMinor, input.courierReference);
      return state ? Response.json({ ok: true, state }) : conflict();
    }
    if (input.action === "request-refund") {
      const refund = await requestDurableRefund(input.orderId, actor, input.requestKey, input.amountMinor);
      return refund ? Response.json({ ok: true, state: refund.state }) : conflict();
    }
    const stripe = getStripe();
    if (!stripe) return Response.json({ error: "Stripe sandbox unavailable" }, { status: 503 });
    const account = await stripe.accounts.retrieve();
    if (input.action === "reconcile-expiry" || input.action === "cancel-stripe") {
      const attempt = await findSandboxAttempt(account.id, input.orderId, { in: ["CREATING", "OPEN", "UNCERTAIN"] });
      if (!attempt) {
        return input.action === "cancel-stripe" && await releaseDurableOrder(input.orderId, "cancel-unattempted")
          ? Response.json({ ok: true }) : conflict();
      }
      return await reconcileDurableSession(stripe, attempt, input.action === "cancel-stripe") ? Response.json({ ok: true }) : conflict();
    }
    const attempt = await findSandboxAttempt(account.id, input.orderId, "PAID");
    if (!attempt) return conflict();
    const refundedMinor = await reconcileDurableRefunds(stripe, attempt);
    const state = refundedMinor === attempt.expectedMinor ? "full" : refundedMinor > 0 ? "partial" : "none";
    return Response.json({ refundedMinor, state }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Order reconciliation failed" }, { status: 503 });
  }
}
