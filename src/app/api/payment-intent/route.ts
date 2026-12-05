import { NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/src/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  try {
    const { orderId } = await req.json();
    if (!orderId)
      return NextResponse.json({ error: "Order ID required" }, { status: 400 });

    const order = await prisma.order.findUnique({
      where: { id: String(orderId) },
      include: {
        items: {
          include: { product: true },
        },
      },
    });
    if (!order)
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    if (order.paymentMethod !== "STRIPE" || order.paymentStatus !== "PENDING")
      return NextResponse.json({ error: "Order is not payable" }, { status: 400 });
    if (
      order.items.length === 0 ||
      order.items.some(
        (item) =>
          item.productId.startsWith("preview-") ||
          item.product.status !== "active"
      )
    )
      return NextResponse.json({ error: "Order contains unavailable items" }, { status: 400 });

    const amount = Math.round(order.totalAmount * 100);
    if (!Number.isSafeInteger(amount) || amount <= 0)
      return NextResponse.json({ error: "Invalid order total" }, { status: 400 });

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "aed",
            product_data: { name: `Order #${orderId}` },
            unit_amount: amount,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${process.env.NEXT_PUBLIC_URL}/checkout/success?orderId=${orderId}`,
      cancel_url: `${process.env.NEXT_PUBLIC_URL}/checkout?orderId=${orderId}`,
      customer_email: order.email,
      shipping_address_collection: { allowed_countries: ["AE"] },
      metadata: {
        orderId: orderId.toString(),
        email: order.email,
        finalAmount: amount.toString(),
      },
      payment_intent_data: {
        metadata: {
          orderId: orderId.toString(),
          email: order.email,
          finalAmount: amount.toString(),
        },
      },
    });

    return NextResponse.json({ checkoutUrl: session.url });
  } catch (error: any) {
    console.error("Stripe checkout session error:", error);
    return NextResponse.json(
      { error: "Stripe checkout session creation failed" },
      { status: 500 }
    );
  }
}
