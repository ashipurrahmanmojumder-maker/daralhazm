import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyCsrf } from "@/src/lib/csrf";
import { prisma } from "@/src/lib/db";
import { rateLimit } from "@/src/lib/ratelimit";
import { getSessionUserId } from "@/src/lib/session";
import { getStripe, getStripeWebhookSecret } from "@/src/lib/stripe";
import { minimumStripeAedMinor, toAedMinorUnits } from "@/src/lib/checkout-money";
import { checkoutExpiry, paymentLifecycleEnabled } from "@/src/lib/order-lifecycle";
import { openDurableCheckout } from "@/src/lib/durable-stripe";
import type Stripe from "stripe";

const checkoutInput = z.object({
  orderId: z.string().min(1).max(128),
  email: z.string().email().max(254).optional(),
});

export async function POST(req: Request) {
  if (!(await verifyCsrf())) {
    return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
  }

  const input = checkoutInput.safeParse(await req.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: "Invalid checkout request" }, { status: 400 });
  }

  const stripe = getStripe();
  const baseUrl = process.env.NEXT_PUBLIC_URL;
  if (!stripe || !getStripeWebhookSecret() || !baseUrl || !URL.canParse(baseUrl)) {
    return NextResponse.json({ error: "Payment service unavailable" }, { status: 503 });
  }

  try {
    const { orderId, email } = input.data;
    const actor = await getSessionUserId();
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!(await rateLimit(`stripe-checkout:${actor ?? ip}`, 10, "1 m"))) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { isGuest: true } },
        items: { include: { product: true } },
      },
    });
    const isOwner = actor && order?.userId === actor;
    const isGuest = !actor && order && (order.userId === null || order.user?.isGuest);
    if (!order || (!isOwner && !(isGuest && email?.toLowerCase() === order.email.trim().toLowerCase()))) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.paymentMethod !== "STRIPE" || order.paymentStatus !== "PENDING" || order.status !== "PENDING") {
      return NextResponse.json({ error: "Order is not payable" }, { status: 400 });
    }
    if (!order.items.length || order.items.some((item) =>
      item.productId.startsWith("preview-") || item.product.status !== "active"
    )) {
      return NextResponse.json({ error: "Order contains unavailable items" }, { status: 400 });
    }

    const amount = toAedMinorUnits(order.totalAmount);
    if (amount === null || amount < minimumStripeAedMinor) {
      return NextResponse.json({ error: "Invalid order total" }, { status: 400 });
    }

    const base = new URL(baseUrl);
    if (base.username || base.password || (base.protocol !== "https:" &&
      !(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)))) {
      return NextResponse.json({ error: "Payment service unavailable" }, { status: 503 });
    }
    // Keep retries inside Stripe's minimum idempotency retention window.
    const expiresAt = checkoutExpiry(order.createdAt);
    if (expiresAt - Date.now() / 1000 <= 60 * 60) {
      return NextResponse.json({ error: "Checkout session has expired" }, { status: 409 });
    }
    const success = new URL("/checkout/success", base);
    success.searchParams.set("orderId", orderId);
    const cancel = new URL("/checkout", base);
    cancel.searchParams.set("orderId", orderId);
    const metadata = { orderId };
    const parameters: Stripe.Checkout.SessionCreateParams = {
      payment_method_types: ["card"],
      line_items: [{
        price_data: { currency: "aed", product_data: { name: `Order #${orderId}` }, unit_amount: amount },
        quantity: 1,
      }],
      mode: "payment",
      expires_at: expiresAt,
      adaptive_pricing: { enabled: false },
      success_url: success.href,
      cancel_url: cancel.href,
      customer_email: order.email,
      metadata,
      payment_intent_data: { metadata },
    };
    const session = paymentLifecycleEnabled()
      ? await openDurableCheckout(stripe, orderId, parameters)
      : await stripe.checkout.sessions.create(parameters, { idempotencyKey: `order-checkout:${orderId}` });

    if (!session?.url || session.status === "expired" || session.status === "complete") {
      return NextResponse.json({ error: "Checkout session is unavailable" }, { status: 409 });
    }
    return NextResponse.json({ checkoutUrl: session.url });
  } catch {
    return NextResponse.json({ error: "Stripe checkout session creation failed" }, { status: 502 });
  }
}
