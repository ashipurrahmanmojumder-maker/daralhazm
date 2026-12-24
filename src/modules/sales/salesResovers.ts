import { prisma } from "@/src/lib/db";
import { validateAdmin } from "@/src/lib/isAdmin";
import { invalidateProducts } from "@/src/lib/catalog-cache";
import { GraphQLError } from "graphql";
import { toAedMinorUnits } from "@/src/lib/checkout-money";

// --- Types ---
interface Context {
  userId: string;
}

interface SaleItemInput {
  productId: string;
  quantity: number;
}

interface CreateSaleArgs {
  subtotal: number;
  grandTotal: number;
  vat: number;
  discount: number;
  paymentMethod: "CASH" | "ONLINE";
  giftCard?: boolean;
  CashRecived?: number; // DB Schema typo preserved
  items: SaleItemInput[];
}

interface SalesQueryArgs {
  skip?: number;
  take?: number;
}

export const salesResolvers = {
  Query: {
    sales: async (
      _: unknown,
      { skip = 0, take = 50 }: SalesQueryArgs,
      context: Context
    ) => {
      await validateAdmin(context.userId);

      try {

        // 2. Fetch Data with Pagination
        const [sales, totalCount] = await Promise.all([
          prisma.sales.findMany({
            skip,
            take,
            orderBy: { createdAt: "desc" },
            include: {
              orderItems: {
                include: {
                  product: {
                    select: { id: true, name: true, price: true, sku: true },
                  },
                },
              },
            },
          }),
          prisma.sales.count(),
        ]);

        const result = { sales, totalCount };


        // If strict on returning array only, just return `sales`.
        return sales;
      } catch (error) {
        console.error("Query.sales failed:", error);
        throw new GraphQLError("Failed to fetch sales history");
      }
    },
    sale: async (_: unknown, args: { id: string }, context: Context) => {
      await validateAdmin(context.userId);

      try {
        const sale = await prisma.sales.findUnique({
          where: { id: args.id },
          include: {
            orderItems: {
              include: {
                product: {
                  select: { id: true, name: true, price: true, sku: true },
                },
              },
            },
          },
        });
        return sale;
      } catch (error) {
        throw new GraphQLError("Failed to fetch sale details");
      }
    },
  },

  Mutation: {
    createSale: async (_: unknown, args: CreateSaleArgs, context: Context) => {
      await validateAdmin(context.userId);

      const { items, ...financials } = args;

      // 1. Validate Input Structure
      if (!items?.length || items.some(item => !Number.isSafeInteger(item.quantity) || item.quantity <= 0) ||
          new Set(items.map(item => item.productId)).size !== items.length) {
        throw new GraphQLError("Enter one positive quantity per product.", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }

      // 2. Transaction: quantity Check -> Create Sale -> Update quantity
      try {
        const result = await prisma.$transaction(async (tx) => {
          // A. Fetch current quantity for all items
          const productIds = items.map((i) => i.productId);
          const productsInDb = await tx.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, name: true, price: true, quantity: true, status: true },
          });

          // B. Server-Side Validation (quantity & Math)
          let calculatedSubtotal = 0;
          const lines: { id: string; price: number; quantity: number }[] = [];

          for (const item of items) {
            const product = productsInDb.find((p) => p.id === item.productId);

            if (!product || product.status !== "active") {
              throw new GraphQLError("A product is no longer available. Refresh the catalog.", {
                extensions: { code: "BAD_USER_INPUT" },
              });
            }

            // Check quantity
            if (product.quantity < item.quantity) {
              throw new Error(
                `Insufficient quantity for ${product.name}. Available: ${product.quantity}`
              );
            }

            const minor = toAedMinorUnits(product.price);
            if (minor === null) throw new Error("Sale totals changed. Refresh the product prices.");
            calculatedSubtotal += minor * item.quantity;
            lines.push({ id: item.productId, price: product.price, quantity: item.quantity });
          }

          const discount = toAedMinorUnits(financials.discount);
          const submittedVat = toAedMinorUnits(financials.vat);
          const submittedTotal = toAedMinorUnits(financials.grandTotal);
          if (discount === null || discount > calculatedSubtotal || submittedVat === null || submittedTotal === null ||
              toAedMinorUnits(financials.subtotal) !== calculatedSubtotal) {
            throw new Error("Sale totals changed. Refresh the product prices.");
          }
          const taxable = calculatedSubtotal - discount;
          const vat = Math.round(taxable * 0.05);
          const total = taxable + vat;
          const cash = financials.CashRecived == null ? null : toAedMinorUnits(financials.CashRecived);
          // The cart rounds the submitted discount and tax independently.
          if (Math.abs(submittedVat - vat) > 1 || Math.abs(submittedTotal - total) > 1 ||
              (financials.paymentMethod === "CASH" && (cash === null || cash < total))) {
            throw new Error("Sale totals changed. Refresh the product prices.");
          }

          for (const line of lines.sort((left, right) => left.id.localeCompare(right.id))) {
            const updated = await tx.product.updateMany({
              where: { id: line.id, status: "active", price: line.price, quantity: { gte: line.quantity } },
              data: { quantity: { decrement: line.quantity } },
            });
            if (updated.count !== 1) throw new Error("Insufficient quantity or product price changed.");
          }

          // C. Create the Sale
          const newSale = await tx.sales.create({
            data: {
              subtotal: calculatedSubtotal / 100,
              grandTotal: total / 100,
              vat: vat / 100,
              discount: discount / 100,
              paymentMethod: financials.paymentMethod,
              giftCard: financials.giftCard || false,
              CashRecived: financials.paymentMethod === "CASH" && cash !== null ? cash / 100 : null,
              orderItems: {
                create: items.map((item) => ({
                  productId: item.productId,
                  quantity: item.quantity,
                })),
              },
            },
            include: {
              orderItems: true,
            },
          });

          return newSale;
        });

        await invalidateProducts();

        return result;
      } catch (error) {
        if (error instanceof GraphQLError) throw error;
        if (error instanceof Error && (error.message.startsWith("Insufficient quantity") ||
          error.message === "Sale totals changed. Refresh the product prices.")) {
          throw new GraphQLError(error.message, {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }

        throw new GraphQLError("Transaction failed. Order not processed.", {
          extensions: {
            code: "INTERNAL_SERVER_ERROR",
          },
        });
      }
    },
  },
};
