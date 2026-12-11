import { prisma } from "@/src/lib/db";
import { isAdmin } from "@/src/lib/isAdmin";
import { confirmedOrder, paidOrderAverage } from "@/src/lib/marketing/reporting";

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
        const now = new Date();
        const startDate = new Date();
        startDate.setDate(now.getDate() - timeRange);
        startDate.setHours(0, 0, 0, 0);

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const priorStart = new Date(startDate.getTime() - (now.getTime() - startDate.getTime()));

        const yesterdayStart = new Date(todayStart);
        yesterdayStart.setDate(todayStart.getDate() - 1);

        // Parallel queries
        const [
          revenueAgg,
          revenueYesterdayAgg,
          totalOrders,
          ordersYesterday,
          totalCustomers,
          customersYesterday,
          activeProducts,
          productsYesterday,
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
            where: { ...confirmedOrder, createdAt: { gte: startDate, lte: now } },
          }),
          prisma.order.aggregate({
            _sum: { totalAmount: true },
            where: { ...confirmedOrder, createdAt: { gte: priorStart, lt: startDate } },
          }),
          prisma.order.count({
            where: { createdAt: { gte: startDate, lte: now } },
          }),
          prisma.order.count({
            where: { createdAt: { gte: priorStart, lt: startDate } },
          }),
          prisma.user.count({ where: { role: { in: ["USER", "GUEST"] } } }),
          prisma.user.count({
            where: {
              role: "USER",
              createdAt: { gte: yesterdayStart, lt: todayStart },
            },
          }),
          prisma.product.count({ where: { status: "active" } }),
          prisma.product.count({
            where: {
              status: "active",
              createdAt: { gte: yesterdayStart, lt: todayStart },
            },
          }),
          prisma.order.count({ where: { status: "PENDING" } }),
          prisma.product.count({ where: { status: "active", trackQuantity: true, quantity: { lte: prisma.product.fields.lowStockThreshold } } }),
          prisma.review.count({ where: { createdAt: { gte: startDate } } }),
          prisma.order.count({
            where: { status: "DELIVERED", createdAt: { gte: todayStart } },
          }),
          prisma.order.findMany({
            where: { createdAt: { gte: startDate, lte: now } },
            orderBy: { createdAt: "desc" },
            take: 5,
            include: { user: true, items: { include: { product: true } } },
          }),
          prisma.$queryRaw<{ id: string; name: string; units: bigint; value: number }[]>`
            SELECT p.id, p.name, SUM(i.quantity) AS units, SUM(i.quantity * i.price) AS value
            FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId" JOIN "Product" p ON p.id = i."productId"
            WHERE o."createdAt" >= ${startDate} AND o."createdAt" <= ${now}
              AND o."paymentStatus" = 'PAID' AND o.status <> 'CANCELLED'
            GROUP BY p.id, p.name ORDER BY units DESC, p.id LIMIT 5
          `,
          prisma.paymentRefund.aggregate({
            where: { state: "SUCCEEDED", attempt: { order: { createdAt: { gte: startDate, lte: now } } } },
            _sum: { amountMinor: true },
          }),
        ]);

        // Growth calculations
        const totalRevenue = revenueAgg._sum.totalAmount || 0;
        const revenueYesterday = revenueYesterdayAgg._sum.totalAmount || 0;
        const revenueGrowth =
          revenueYesterday > 0
            ? ((totalRevenue - revenueYesterday) / revenueYesterday) * 100
            : 0;
        const ordersGrowth =
          ordersYesterday > 0
            ? ((totalOrders - ordersYesterday) / ordersYesterday) * 100
            : 0;
        const customersGrowth =
          customersYesterday > 0
            ? ((totalCustomers - customersYesterday) / customersYesterday) * 100
            : 0;
        const productsGrowth =
          productsYesterday > 0
            ? ((activeProducts - productsYesterday) / productsYesterday) * 100
            : 0;

        // Recent Orders
        const recentOrders = recentOrdersRaw.map((o) => ({
          id: o.id,
          orderNumber: o.id,
          total: o.totalAmount,
          status: o.status,
          createdAt: o.createdAt,
          customer: o.user
            ? { id: o.user.id, name: `${o.user.firstName} ${o.user.lastName}` }
            : { id: "unknown", name: "Unknown Customer" },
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
          revenueGrowth: parseFloat(revenueGrowth.toFixed(1)),
          totalOrders,
          ordersGrowth: parseFloat(ordersGrowth.toFixed(1)),
          activeProducts,
          productsGrowth: parseFloat(productsGrowth.toFixed(1)),
          totalCustomers,
          customersGrowth: parseFloat(customersGrowth.toFixed(1)),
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
