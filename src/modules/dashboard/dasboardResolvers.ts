import { prisma } from "@/src/lib/db";
import { isAdmin } from "@/src/lib/isAdmin";
import { confirmedOrder, growthPercent, paidOrderAverage, reportingWindow } from "@/src/lib/marketing/reporting";
import { customerName } from "@/src/lib/admin-orders";

export const DashboardResolvers = {
  Query: {
    dashboardMetrics: async (
      _: any,
      args: { timeRange?: number },
      context: { userId: string }
    ) => {
      const timeRange = args.timeRange ?? 7;
      if (!Number.isInteger(timeRange) || timeRange < 1 || timeRange > 90) throw new Error("Invalid reporting period");
      const { userId } = context;

      if (!userId) throw new Error("user ID not found");

      const userRole = await isAdmin(userId);
      if (userRole.role !== "ADMIN") throw new Error("Not authorized");

      try {
        const { current, previous, todayStart } = reportingWindow(timeRange);
        // Orders are grouped by placement date. Customers and inventory are live counts.
        const [
          revenueAgg,
          priorRevenue,
          totalOrders,
          priorOrders,
          totalCustomers,
          activeProducts,
          paidCouponOrders,
          pendingOrders,
          lowStockItems,
          newReviews,
          completedToday,
          recentOrdersRaw,
          topProductStats,
          confirmedRefunds,
        ] = await prisma.$transaction([
          prisma.order.aggregate({
            _sum: { totalAmount: true },
            _count: { _all: true },
            where: { ...confirmedOrder, createdAt: current },
          }),
          prisma.order.aggregate({
            _sum: { totalAmount: true },
            where: { ...confirmedOrder, createdAt: previous },
          }),
          prisma.order.count({
            where: { createdAt: current },
          }),
          prisma.order.count({
            where: { createdAt: previous },
          }),
          prisma.user.count({ where: { role: { in: ["USER", "GUEST"] } } }),
          prisma.product.count({ where: { status: "active" } }),
          prisma.order.count({
            where: { ...confirmedOrder, createdAt: current, couponUsage: { isNot: null } },
          }),
          prisma.order.count({ where: { status: "PENDING" } }),
          prisma.product.count({ where: { status: "active", trackQuantity: true, quantity: { lte: prisma.product.fields.lowStockThreshold } } }),
          prisma.review.count({ where: { createdAt: current } }),
          prisma.order.count({
            where: { status: "DELIVERED", createdAt: { gte: todayStart, lte: current.lte } },
          }),
          prisma.order.findMany({
            where: { createdAt: current },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 5,
            select: {
              id: true, totalAmount: true, status: true, createdAt: true,
              firstName: true, lastName: true,
              user: { select: { id: true, firstName: true, lastName: true } },
              items: { select: { quantity: true, price: true, product: { select: { id: true, name: true } } } },
            },
          }),
          prisma.$queryRaw<{ id: string; name: string; units: bigint; value: number }[]>`
            SELECT p.id, p.name, SUM(i.quantity) AS units, SUM(i.quantity * i.price) AS value
            FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId" JOIN "Product" p ON p.id = i."productId"
            WHERE o."createdAt" >= ${current.gte} AND o."createdAt" <= ${current.lte}
              AND o."paymentStatus" = 'PAID' AND o.status <> 'CANCELLED'
            GROUP BY p.id, p.name ORDER BY units DESC, p.id LIMIT 5
          `,
          prisma.paymentRefund.aggregate({
            where: { state: "SUCCEEDED", attempt: { order: { createdAt: current } } },
            _sum: { amountMinor: true },
          }),
        ]);

        // Growth calculations
        const totalRevenue = revenueAgg._sum.totalAmount || 0;
        const revenueGrowth = growthPercent(totalRevenue, priorRevenue._sum.totalAmount ?? 0);
        const ordersGrowth = growthPercent(totalOrders, priorOrders);

        // Recent Orders
        const recentOrders = recentOrdersRaw.map((o) => ({
          id: o.id,
          orderNumber: o.id,
          total: o.totalAmount,
          status: o.status,
          createdAt: o.createdAt,
          customer: {
            id: o.user?.id ?? `guest-${o.id}`,
            name: customerName(o) || (o.user && customerName(o.user)) || "Guest customer",
          },
          items: o.items.map((i) => ({
            quantity: i.quantity,
            product: {
              id: i.product.id,
              name: i.product.name,
              price: i.price,
            },
          })),
        }));

        const topProducts = topProductStats.map(product => ({
          id: product.id, name: product.name, sales: Number(product.units), revenue: product.value,
        }));

        const metrics = {
          totalRevenue,
          averagePaidOrderValue: paidOrderAverage(totalRevenue, revenueAgg._count._all),
          confirmedRefundAmount: (confirmedRefunds._sum.amountMinor ?? 0) / 100,
          revenueGrowth,
          paidOrders: revenueAgg._count._all,
          paidCouponOrders,
          totalOrders,
          ordersGrowth,
          activeProducts,
          productsGrowth: null,
          totalCustomers,
          customersGrowth: null,
          pendingOrders,
          lowStockItems,
          newReviews,
          completedToday,
          recentOrders,
          topProducts,
        };

        return metrics;
      } catch {
        console.error("Dashboard metrics read failed");
        throw new Error("Failed to fetch dashboard data");
      }
    },
  },
};
