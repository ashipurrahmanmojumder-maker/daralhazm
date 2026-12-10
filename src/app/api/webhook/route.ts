import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/src/lib/db";
import { getStripe, getStripeWebhookSecret } from "@/src/lib/stripe";
import { sendOrderConfirmationEmail } from "@/src/lib/email";
import { minimumStripeAedMinor, toAedMinorUnits } from "@/src/lib/checkout-money";
import { paymentLifecycleEnabled } from "@/src/lib/order-lifecycle";
import { enqueuePaymentEvent } from "@/src/lib/payment-jobs";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = getStripeWebhookSecret();
  const signature = req.headers.get("stripe-signature");
  if (!stripe || !secret) {
    return NextResponse.json({ error: "Webhook unavailable" }, { status: 503 });
  }
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  if (event.livemode !== false) {
    return NextResponse.json({ error: "Unexpected payment mode" }, { status: 400 });
  }

  if (paymentLifecycleEnabled()) {
    try {
      await enqueuePaymentEvent(stripe, event);
      return NextResponse.json({ received: true });
    } catch {
      return NextResponse.json({ error: "Webhook reconciliation failed" }, { status: 500 });
    }
  }
  if (event.type !== "payment_intent.succeeded") return NextResponse.json({ received: true });

  const intent = event.data.object;
  if (!intent.metadata.orderId || intent.currency !== "aed" || intent.status !== "succeeded") {
    return NextResponse.json({ received: true });
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id: intent.metadata.orderId },
      include: { items: { include: { product: true } } },
    });
    if (!order) return NextResponse.json({ received: true });
    const amount = toAedMinorUnits(order.totalAmount);
    if (amount === null || amount < minimumStripeAedMinor || intent.amount_received !== amount || intent.amount !== amount) {
      return NextResponse.json({ received: true });
    }

    const result = await prisma.order.updateMany({
      where: {
        id: order.id,
        totalAmount: order.totalAmount,
        paymentMethod: "STRIPE",
        paymentStatus: "PENDING",
        status: "PENDING",
      },
      data: { paymentStatus: "PAID", status: "PROCESSING", stripePaymentId: intent.id },
    });
    if (result.count === 1 && !paymentLifecycleEnabled()) {
      await sendOrderConfirmationEmail(order, { firstName: order.firstName, email: order.email })
        .catch(() => console.error("Paid order confirmation could not be sent"));
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
