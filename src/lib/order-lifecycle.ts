import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/db";
import { invalidateProducts } from "@/src/lib/catalog-cache";
import { toAedMinorUnits } from "@/src/lib/checkout-money";

export const reservationVersion = "daralhazm-v1";
export const checkoutExpiry = (createdAt: Date) => Math.floor(createdAt.getTime() / 1000) + 86_400;

export function paymentLifecycleEnabled() {
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL || process.env.VERCEL_ENV ||
      process.env.STRIPE_LIFECYCLE_TEST_ENABLED !== "true") return false;
  const database = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || "";
  if (!URL.canParse(database)) return false;
  const url = new URL(database);
  return url.hostname.replace("-pooler.", ".") === "ep-lucky-pine-bbofj4f1.c-15.us-east-1.aws.neon.tech" &&
    url.pathname === "/neondb" && ["require", "verify-full"].includes(url.searchParams.get("sslmode") ?? "");
}

type Reservation = {
  id: string;
  paymentMethod: "COD" | "STRIPE";
  stripePaymentId?: null;
  status: "PENDING" | "PROCESSING";
};

export async function releaseOrderReservation(reservation: Reservation) {
  const changed = await prisma.$transaction(async tx => {
    const result = await tx.order.updateMany({
      where: { ...reservation, paymentStatus: "PENDING" },
      data: { status: "CANCELLED", paymentStatus: reservation.paymentMethod === "STRIPE" ? "FAILED" : "PENDING" },
    });
    if (result.count !== 1) return false;
    const items = await tx.orderItem.findMany({
      where: { orderId: reservation.id },
      select: { productId: true, quantity: true },
      orderBy: { productId: "asc" },
    });
    if (!items.length) throw new Error("Order has no inventory lines");
    for (const item of items) {
      if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) throw new Error("Invalid reserved quantity");
      await tx.product.update({
        where: { id: item.productId },
        data: { quantity: { increment: item.quantity } },
      });
    }
    return true;
  });
  if (changed) await invalidateProducts();
  return changed;
}

export function fulfillmentFilter(target: string): Prisma.OrderWhereInput | null {
  if (target === "PROCESSING") return { paymentMethod: "COD", status: "PENDING", paymentStatus: "PENDING" };
  if (target !== "SHIPPED" && target !== "DELIVERED") return null;
  return {
    status: target === "SHIPPED" ? "PROCESSING" : "SHIPPED",
    OR: [
      { paymentMethod: "COD", paymentStatus: "PENDING" },
      { paymentMethod: "STRIPE", paymentStatus: "PAID" },
    ],
  };
}

export async function recordCodCollection(id: string, collectedMinor: number) {
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order || collectedMinor !== toAedMinorUnits(order.totalAmount) ||
      order.paymentMethod !== "COD" || order.status !== "DELIVERED") return false;
  if (order.paymentStatus === "PAID") return true;
  const result = await prisma.order.updateMany({
    where: { id, paymentMethod: "COD", status: "DELIVERED", paymentStatus: "PENDING", totalAmount: order.totalAmount },
    data: { paymentStatus: "PAID" },
  });
  return result.count === 1;
}
