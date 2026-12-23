import { previewCodEnabled } from "@/src/lib/preview-cod";
import { productImageOrder } from "@/src/lib/product-gallery-db";
import { confirmedOrder } from "@/src/lib/marketing/reporting";
import { prisma } from "@/src/lib/db";
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { GraphQLError } from "graphql";
import { minimumStripeAedMinor, toAedMinorUnits } from "@/src/lib/checkout-money";
// Force TS Re-eval
import type { Prisma } from "@prisma/client";
import { orderPageSize, orderSearchTerms } from "@/src/lib/admin-orders";
import { isAdmin, validateAdmin } from "@/src/lib/isAdmin";
import { sendPushToAll } from "@/src/lib/notify";
import { invalidateProducts } from "@/src/lib/catalog-cache";
import { sendOrderConfirmationEmail } from "@/src/lib/email";
import type { EmailLocale } from "@/src/lib/transactional-email";
import { getStripe, getStripeWebhookSecret } from "@/src/lib/stripe";
import { checkoutExpiry, fulfillmentFilter, paymentLifecycleEnabled } from "@/src/lib/order-lifecycle";
import { lockOrder, queueOrderEmail, releaseDurableOrder } from "@/src/lib/durable-order";
import { after } from "next/server";
import { paidPurchase } from "@/src/lib/analytics/purchase";
import { checkoutDiscount, discountApplies } from "@/src/lib/discount-scope";
const checkoutMaxAttempts = 3;

function checkoutConflictCode(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return null;
  if (error.code === "P2034" || error.code === "40001" || error.code === "40P01") return error.code;
  if (error.code === "P2010" && "meta" in error && error.meta &&
      typeof error.meta === "object" && "code" in error.meta &&
      (error.meta.code === "40001" || error.meta.code === "40P01")) return error.meta.code;
  return null;
}

async function retryCheckout<T>(attempt: () => Promise<T>): Promise<T> {
  for (let number = 1; ; number++) {
    try {
      return await attempt();
    } catch (error) {
      const code = checkoutConflictCode(error);
      if (!code) throw error;
      console.warn("Checkout database conflict", { code, attempt: number });
      if (number === checkoutMaxAttempts) {
        throw new GraphQLError("Checkout is busy. Please try placing your order again.", {
          extensions: { code: "CHECKOUT_BUSY" },
        });
      }
      await delay(number * 25 + Math.floor(Math.random() * 25));
    }
  }
}

export interface OrderItemInput {
  productId: string;
  quantity: number;
  price: number;
  size?: string;
  color?: string;
}

export interface CreateOrderInput {
  checkoutAttemptId: string;
  userId?: string; // Optional for guest checkout
  isGuest?: boolean; // Flag to identify guest checkout

  // Customer Info
  firstName: string;
  lastName: string;
  email: string;
  phone: string;

  // Shipping Address
  address: string;
  city: string;
  emirate: string;
  postalCode?: string;

  // Payment Info
  paymentMethod: "COD" | "STRIPE";
  stripePaymentId?: string; // Stripe intent/charge ID
  cardLast4?: string; // Only for STRIPE

  // Delivery Options
  deliveryType: "STANDARD" | "EXPRESS" | "SCHEDULED";
  deliveryDate?: string;
  deliveryTime?: string;
  specialInstructions?: string;

  // Order Items
  items: OrderItemInput[];

  // Coupon
  couponCode?: string;

  // Gift Card
  hasGiftCard?: boolean;
  giftCardFee?: number;
  giftCardSize?: string;
  giftCardTheme?: string;
  giftRecipient?: string;
  giftSender?: string;
  giftMessage?: string;

  // Order Total
  totalAmount: number;
}

type OrderStats = {
  totalOrders: number;
  pending: number;
  processing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  revenue: number;
};

type OrderStatus =
  | "PENDING"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

interface UpdateOrderStatusArgs {
  id: string;
  status: OrderStatus;
}
export const OrderResolvers = {
  Query: {
    adminOrderPage: async (
      _: unknown,
      args: { page: number; search: string; status?: OrderStatus | null },
      context: { userId: string | null }
    ) => {
      await validateAdmin(context.userId);
      if (!Number.isInteger(args.page) || args.page < 1 || args.page > 1_000_000) {
        throw new GraphQLError("Invalid page");
      }
      const where: Prisma.OrderWhereInput = {
        ...(args.status && { status: args.status }),
        AND: orderSearchTerms(args.search).map(word => {
          const match = { contains: word, mode: "insensitive" as const };
          return { OR: [{ id: match }, { firstName: match }, { lastName: match }] };
        }),
      };
      const [total, rows] = await prisma.$transaction([
        prisma.order.count({ where }),
        prisma.order.findMany({
          where, skip: (args.page - 1) * orderPageSize, take: orderPageSize,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: {
            id: true, firstName: true, lastName: true, status: true, paymentMethod: true,
            paymentStatus: true, totalAmount: true, createdAt: true, deliveryDate: true,
          },
        }),
      ]);
      return { total, rows };
    },
    allOrders: async (_: any, __: any, context: { userId: string }) => {
      try {
        const { userId } = context;
        if (!userId) throw new Error("user ID not found");
        const userRole = await isAdmin(userId);
        // 🔹 Admin check
        if (userRole.role !== "ADMIN") throw new Error("Not authorized");
        const orders = await prisma.order.findMany({
          orderBy: {
            createdAt: "desc",
          },
        });
        if (!orders) throw new Error("Orders not available");
        return orders;
      } catch (error: any) {
        throw new Error(error.message);
      }
    },
    orderStats: async (_: any, __: any, context: { userId: string }) => {
      try {
        const { userId } = context;
        if (!userId) throw new Error("User not found");
        const userRole = await isAdmin(userId);
        if (userRole.role !== "ADMIN") throw new Error("Unauthorized");

        const [
          totalOrders,
          pending,
          processing,
          shipped,
          delivered,
          cancelled,
          revenue,
        ] = await Promise.all([
          prisma.order.count(),
          prisma.order.count({ where: { status: "PENDING" } }),
          prisma.order.count({ where: { status: "PROCESSING" } }),
          prisma.order.count({ where: { status: "SHIPPED" } }),
          prisma.order.count({ where: { status: "DELIVERED" } }),
          prisma.order.count({ where: { status: "CANCELLED" } }),
          prisma.order.aggregate({
            where: confirmedOrder,
            _sum: { totalAmount: true },
          }),
        ]);
        const stats: OrderStats = {
          totalOrders,
          pending,
          processing,
          shipped,
          delivered,
          cancelled,
          revenue: revenue._sum.totalAmount || 0,
        };
        return stats;
      } catch (error: any) {
        throw new Error(error.message);
      }
    },
    orderById: async (_: any, args: { id: string; email?: string | null }, context: { userId: string | null }) => {
      try {
        const { id } = args;

        if (!id) throw new Error("Id not found");
        const admin = context.userId
          ? (await isAdmin(context.userId)).role === "ADMIN"
          : false;
        const order = await prisma.order.findUnique({
          where: {
            id: id,
          },
          include: {
            user: { select: { isGuest: true } },
            items: {
              include: {
                product: admin ? { include: { images: { orderBy: productImageOrder, select: { url: true } } } } : true,
              },
            },
          },
        });
        const isOwner = Boolean(context.userId && order?.userId === context.userId);
        const guestEmailMatches = Boolean(
          !context.userId &&
          (order?.userId === null || order?.user?.isGuest) &&
          args.email &&
          order.email.toLowerCase() === args.email.trim().toLowerCase()
        );
        if (!order || (!admin && !isOwner && !guestEmailMatches)) throw new Error("Order not found");
        return order;
      } catch (error: any) {
        throw new Error(error.message);
      }
    },
    ordersByUser: async (
      _: any,
      args: { userId: string },
      context: { userId: string }
    ) => {
      try {
        const { userId } = args;

        if (!userId || !context.userId || (context.userId !== userId && (await isAdmin(context.userId)).role !== "ADMIN")) throw new Error("Forbidden");
        const orders = await prisma.order.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        });

        if (!orders) throw new Error("No orders found for this user");
        return orders;
      } catch (error) {
        throw new Error((error as Error).message);
      }
    },
  },
  Order: {
    analyticsPurchase: (order: Parameters<typeof paidPurchase>[0]) =>
      Array.isArray(order.items) ? paidPurchase(order) : null,
  },
  Mutation: {
    createOrder: async (_: unknown, { input }: { input: CreateOrderInput }, context: { userId: string | null; emailLocale?: EmailLocale }) => retryCheckout(async () => {
      let orderId: string | undefined;
      const orderRelations = {
        items: { include: { product: true } },
        user: true,
        couponUsage: { include: { coupon: true } },
      } as const;
      try {
        const {
          isGuest, couponCode, items: inputItems, userId: inputUserId,
          stripePaymentId, cardLast4, checkoutAttemptId, ...orderInput
        } = input;
        if (stripePaymentId || cardLast4) throw new Error("Payment details must come from Stripe");
        const userId = context.userId;
        if (inputUserId && inputUserId !== userId) throw new Error("Forbidden");
        if (!userId && isGuest === false) throw new Error("Authentication required");
        if (!inputItems.length || inputItems.some((item) =>
          !Number.isSafeInteger(item.quantity) || item.quantity < 1
        )) {
          throw new Error("Invalid order quantities");
        }
        if (inputItems.some((item) => item.productId.startsWith("preview-"))) {
          throw new Error("Development preview items cannot be ordered");
        }
        if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(checkoutAttemptId)) {
          throw new Error("Invalid checkout attempt");
        }
        orderId = createHash("sha256").update(JSON.stringify([
          userId, userId ? null : input.email.trim().toLowerCase(), checkoutAttemptId.toLowerCase(),
        ])).digest("hex").slice(0, 32);
        const existingOrder = await prisma.order.findUnique({ where: { id: orderId }, include: orderRelations });
        if (existingOrder) return existingOrder;
        const checkoutUrl = process.env.NEXT_PUBLIC_URL;
        if (input.paymentMethod === "STRIPE" &&
          (!getStripe() || !getStripeWebhookSecret() || !checkoutUrl || !URL.canParse(checkoutUrl))) {
          throw new Error("Card payment is unavailable");
        }
        const paymentSettings = await prisma.paymentSetting.findFirst();
        const paymentEnabled = input.paymentMethod === "STRIPE"
          ? paymentSettings?.stripeEnabled : paymentSettings?.codEnabled;
        if (!paymentEnabled) throw new Error("Selected payment method is unavailable");

        // 2 Fetch settings for fees
        const settings = await prisma.storeSettings.findFirst() as any;
        if (!settings) throw new Error("Store settings not found");

        // 3. Fetch Fresh Product Data (Verify existence and price)
        const productIds = inputItems.map((item) => item.productId);
        const dbProducts = await prisma.product.findMany({
          where: { id: { in: productIds } },
        });

        // 4. Validation & Server-side Price Calculation
        let calculatedSubtotal = 0;
        const itemsToCreate = inputItems.map((inputItem) => {
          const product = dbProducts.find((p) => p.id === inputItem.productId);

          if (!product)
            throw new Error(`Product ${inputItem.productId} not found`);
          if (product.status !== "active")
            throw new Error(`${product.name} is no longer available`);
          if (inputItem.price !== product.price)
            throw new Error("Product price changed. Refresh your cart and try again.");

          // CRITICAL: Use product.price from DB, NOT input.price from frontend
          calculatedSubtotal += product.price * inputItem.quantity;

          return {
            productId: product.id,
            quantity: inputItem.quantity,
            price: product.price, // Use DB price
            size: inputItem.size, // Save size
            color: inputItem.color, // Save color
          };
        }) as any[];

        // 4. Coupon Logic
        let discountAmount = 0;
        let freeShipping = false;
        let couponId = null;
        let couponUsageLimit: number | null = null;
        let couponUserLimit: number | null = null;
        let newUsersOnly = false;
        let promotionId = null;

        if (couponCode) {
          // Try to find a regular coupon first
          let coupon = await prisma.coupon.findUnique({
            where: { code: couponCode.toUpperCase() },
          });

          let isPromotion = false;

          if (!coupon) {
            // Try to find a promotion
            const promotion = await prisma.promotion.findFirst({
              where: {
                promoCode: {
                  equals: couponCode,
                  mode: "insensitive",
                },
              },
            });

            if (promotion) {
              if ((promotion.scope === "PRODUCT" && (!promotion.products.length ||
                  !discountApplies(dbProducts, { products: promotion.products }))) ||
                  (promotion.scope === "CATEGORY" && (!promotion.categories.length ||
                  !discountApplies(dbProducts, { categories: promotion.categories })))) {
                throw new Error("Discount does not apply to this cart.");
              }
              // Map Promotion to Coupon-like structure for the next steps
              coupon = {
                id: promotion.id,
                code: promotion.promoCode,
                discountType:
                  promotion.discountType === "PERCENTAGE"
                    ? "PERCENTAGE"
                    : "FIXED_AMOUNT",
                discountValue: promotion.discountValue,
                validFrom: promotion.startDate,
                validUntil: promotion.endDate,
                isActive: promotion.isActive && promotion.status === "ACTIVE",
                minimumAmount: null,
                maximumDiscount: null,
                usageLimit: null,
                usageCount: 0,
              } as any;
              isPromotion = true;
              promotionId = promotion.id;
            }
          }

          if (!coupon || !coupon.isActive) {
            throw new Error(`Invalid or expired ${isPromotion ? "promotion" : "coupon"}`);
          }

          if (!isPromotion && (!discountApplies(dbProducts, {
            products: coupon.applicableProducts, categories: coupon.applicableCategories,
          }) || (coupon.applicableUsers?.length && (!userId || !coupon.applicableUsers.includes(userId))) ||
            (coupon.newUsersOnly && !userId))) {
            throw new Error("Discount does not apply to this cart.");
          }

          const now = new Date();
          if (
            now < new Date(coupon.validFrom) ||
            now > new Date(coupon.validUntil)
          ) {
            throw new Error(`${isPromotion ? "Promotion" : "Coupon"} has expired`);
          }

          if (
            coupon.minimumAmount &&
            calculatedSubtotal < coupon.minimumAmount
          ) {
            throw new Error(
              `Minimum order of ${coupon.minimumAmount} AED required`
            );
          }

          if (
            !isPromotion &&
            coupon.usageLimit != null &&
            coupon.usageCount >= coupon.usageLimit
          ) {
            throw new Error("Coupon usage limit reached");
          }

          const discount = checkoutDiscount(calculatedSubtotal, coupon);
          if (!discount) throw new Error("Discount does not apply to this cart.");
          discountAmount = discount.amount;
          freeShipping = discount.freeShipping;

          if (!isPromotion) {
            couponId = coupon.id;
            couponUsageLimit = coupon.usageLimit;
            couponUserLimit = coupon.userUsageLimit;
            newUsersOnly = coupon.newUsersOnly;
          }
        }

        // 6. Dynamic Fee Calculation
        let deliveryCost = 0;
        if (input.deliveryType === "EXPRESS") {
          if (!settings.isExpressEnabled) throw new Error("Express delivery is unavailable");
          deliveryCost = Number(settings.expressDeliveryFee ?? 30);
        } else if (input.deliveryType === "SCHEDULED") {
          if (!settings.isScheduledEnabled) throw new Error("Scheduled delivery is unavailable");
          deliveryCost = Number(settings.scheduledDeliveryFee ?? 10);
        } else {
          // STANDARD: Flat rate or free if over threshold
          const threshold = settings.freeShippingThreshold ? Number(settings.freeShippingThreshold) : null;
          if (threshold !== null && calculatedSubtotal >= threshold) {
            deliveryCost = 0;
          } else {
            deliveryCost = Number(settings.deliveryFlatRate ?? 15);
          }
        }

        // Override if coupon gives free shipping
        if (freeShipping) {
          deliveryCost = 0;
        }

        const codFee = input.paymentMethod === "COD" ? Number(settings.codFee ?? 10) : 0;
        const giftCardFee = (input.hasGiftCard && settings.isGiftCardEnabled) ? Number(settings.giftCardFee ?? 0) : 0;

        // VAT calculation (5%)
        const vatRate = Number(settings.vatRate ?? 5) / 100;
        const vatAmount = Number(((calculatedSubtotal - discountAmount) * vatRate).toFixed(2));

        const finalTotal = Number((calculatedSubtotal - discountAmount + deliveryCost + codFee + giftCardFee + vatAmount).toFixed(2));
        const amount = toAedMinorUnits(finalTotal);
        // COD permits a zero balance. Confirm AED 0 against delivery evidence after delivery.
        if (amount === null || (input.paymentMethod === "STRIPE" && amount < minimumStripeAedMinor)) {
          throw new Error("Order total is outside the supported payment range.");
        }



        // 5. Payment Verification (Server-Side)
        // NOTE: For Stripe Checkout flow, payment happens AFTER order creation.
        // So we skip verification here. The Webhook will handle it.
        // Unless we switch to PaymentIntents (Elements) in the future.

        // 6. TRANSACTION: The "Atomic" Operation

        const order = await prisma.$transaction(async (tx) => {
          // A. Update Stock and verify availability (Atomic Check)
          for (const item of itemsToCreate) {
            const updatedProduct = await tx.product.updateMany({
              where: {
                id: item.productId,
                status: "active",
                price: item.price,
                quantity: { gte: item.quantity }, // Only update if enough stock exists
              },
              data: {
                quantity: { decrement: item.quantity },
              },
            });

            if (updatedProduct.count === 0) {
              const p = dbProducts.find((x) => x.id === item.productId);
              throw new GraphQLError(`There isn?t enough stock for ${p?.name || "this product"}, or its details changed. Refresh your cart and try again.`, {
                extensions: { code: "CHECKOUT_ITEM_UNAVAILABLE" },
              });
            }
          }

          // B. Increment Coupon Count
          if (couponId) {
            const consumed = await tx.coupon.updateMany({
              where: {
                id: couponId,
                isActive: true,
                validFrom: { lte: new Date() },
                validUntil: { gte: new Date() },
                ...(couponUsageLimit === null ? {} : { usageCount: { lt: couponUsageLimit } }),
              },
              data: { usageCount: { increment: 1 } },
            });
            if (consumed.count !== 1) throw new Error("Coupon expired or usage limit reached.");
            if (newUsersOnly && await tx.order.count({ where: { userId, status: { not: "CANCELLED" } } })) {
              throw new Error("Discount does not apply to this cart.");
            }
            if (couponUserLimit != null) {
              const used = await tx.couponUsage.count({
                where: { couponId, OR: [
                  ...(userId ? [{ userId }] : []),
                  { email: { equals: input.email.trim(), mode: "insensitive" } },
                ] },
              });
              if (used >= couponUserLimit) throw new Error("Coupon expired or usage limit reached.");
            }
          }

          // C. Create Order
          const createdOrder = await tx.order.create({
            data: {
              ...orderInput,
              id: orderId,
              user: userId ? { connect: { id: userId } } : undefined,
              totalAmount: finalTotal, // Use our calculated total
              items: {
                create: itemsToCreate,
              },
              couponUsage: couponId
                ? {
                  create: {
                    couponId,
                    discountAmount,
                    orderAmount: finalTotal,
                    userId: userId ?? "guest",
                    email: input.email.trim().toLowerCase(),
                  },
                }
                : undefined,
              // Force extra fields that Typescript doesn't know about yet
              ...({
                hasGiftCard: !!input.hasGiftCard,
                giftCardFee: giftCardFee,
                deliveryCost: deliveryCost,
                codFee: codFee,
                vatAmount: vatAmount,
                discount: discountAmount,
                deliveryDate: input.deliveryDate ? new Date(input.deliveryDate) : null,
              } as any),
            },
            include: orderRelations,
          });

          const previewCod = createdOrder.paymentMethod === "COD" && previewCodEnabled();
          if (paymentLifecycleEnabled() || previewCod) {
            await tx.inventoryReservation.createMany({
              data: createdOrder.items.map(item => ({
                orderItemId: item.id, quantity: item.quantity,
                expiresAt: new Date(checkoutExpiry(createdOrder.createdAt) * 1000),
              })),
            });
            if (!previewCod && createdOrder.paymentMethod === "COD") await queueOrderEmail(tx, createdOrder.id, "received", context.emailLocale);
          }

          // D. Create Internal Notification
          await tx.notification.create({
            data: {
              type: "order_created",
              message: `New order received: ${createdOrder.id} (${finalTotal} AED)`,
              orderId: createdOrder.id,
            },
          });

          return createdOrder;
        }, {
          timeout: 20000, // 20 seconds
          isolationLevel: 'Serializable',
        });

        // 7. Post-Transaction Tasks (Background)

        // A. Send Email Invoice (ONLY FOR COD)
        // For Stripe, the Webhook should send the email after payment success.
        if (orderInput.paymentMethod === "COD" && !previewCodEnabled() && !paymentLifecycleEnabled()) {
          after(async () => {
            await sendOrderConfirmationEmail(order, { firstName: input.firstName, email: input.email }, context.emailLocale)
              .catch(() => console.error("Order confirmation could not be sent"));
          });
        }

        // B. Push notifications
        if (!paymentLifecycleEnabled() && !previewCodEnabled()) {
          after(async () => {
            await sendPushToAll({
              title: "New Order",
              body: "A new order is available in the dashboard.",
              url: "/dashboard/orders",
            }).catch(() => console.error("Order notification could not be sent"));
          });
        }

        await invalidateProducts();

        return order;
      } catch (error) {
        if (error instanceof GraphQLError || checkoutConflictCode(error)) throw error;
        if (orderId && error && typeof error === "object" && "code" in error && error.code === "P2002") {
          const existingOrder = await prisma.order.findUnique({ where: { id: orderId }, include: orderRelations });
          if (existingOrder) return existingOrder;
        }
        // Enhance error message for user
        if (error instanceof Error) {
          if (error.message.endsWith("is unavailable") ||
            error.message === "Product price changed. Refresh your cart and try again." ||
            error.message === "Order total is outside the supported payment range." ||
            error.message === "Discount does not apply to this cart." ||
            error.message === "Coupon expired or usage limit reached.") {
            throw new GraphQLError(error.message, { extensions: { code: "CHECKOUT_VALIDATION" } });
          }
          // if (error.message.includes("Payment")) return new Error(error.message);
        }
        throw new Error(
          "An unexpected error occurred while processing your order."
        );
      }
    }),
    updateOrderStatus: async (
      _: any,
      args: UpdateOrderStatusArgs,
      context: { userId: string }
    ) => {
      try {
        const { userId } = context;
        if (!userId) throw new Error("User not authenticated");

        // Optional: check if user is admin
        const userRole = await isAdmin(userId);
        if (userRole.role !== "ADMIN") throw new Error("Not authorized");

        const auditedCod = previewCodEnabled();
        const relations = { user: true, items: { include: { product: true } } } as const;
        if (!auditedCod && args.status === "CANCELLED" && paymentLifecycleEnabled()) {
          const order = await prisma.order.findUnique({ where: { id: args.id }, include: relations });
          if (order?.paymentMethod !== "COD" || (order.status !== "PENDING" && order.status !== "PROCESSING")) {
            throw new Error("Order is not eligible for manual cancellation");
          }
          const changed = await releaseDurableOrder(order.id);
          if (!changed) throw new Error("Order changed during cancellation");
          return prisma.order.findUniqueOrThrow({ where: { id: args.id }, include: relations });
        }
        const filter = fulfillmentFilter(args.status);
        if (!filter) throw new Error("Unsupported order transition");
        const update = (client: Pick<typeof prisma, "order">) => client.order.update({
          where: { ...filter, id: args.id, ...(auditedCod ? { AND: { paymentMethod: "STRIPE" as const } } : {}) }, data: { status: args.status }, include: relations,
        });
        const updatedOrder = paymentLifecycleEnabled() && args.status === "SHIPPED"
          ? await prisma.$transaction(async tx => {
            await lockOrder(tx, args.id);
            const row = await update(tx);
            if (row.paymentMethod === "COD") {
              const consumed = await tx.inventoryReservation.updateMany({
                where: { orderItem: { orderId: row.id }, releasedAt: null, consumedAt: null }, data: { consumedAt: new Date() },
              });
              if (consumed.count !== row.items.length) throw Error("COD reservation mismatch");
            }
            return row;
          })
          : await update(prisma);
        return updatedOrder;
      } catch {
        throw new Error("Failed to update order status");
      }
    },
    // updateOrderPayment: async (_: any, { id, payme }: { id: string, input: CreateOrderInput }) => {
    //     try {
    //         const update = await prisma.order.update({
    //             where: { id },
    //             data: {
    //                 ...input,
    //             },
    //         })
    //     } catch (error) {

    //     }
    // }
  },
};
