import { DashboardResolvers } from "@/src/modules/dashboard/dasboardResolvers";
import { OrderResolvers } from "@/src/modules/order/orderResolvers";
import { prisma } from "@/src/lib/db";

jest.mock("@/src/lib/db", () => ({
  prisma: {
    user: { findUnique: jest.fn(), count: jest.fn() },
    order: { aggregate: jest.fn(), count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    paymentRefund: { aggregate: jest.fn() },
    product: { count: jest.fn(), fields: { lowStockThreshold: "threshold" } },
    review: { count: jest.fn() },
    $queryRaw: jest.fn(), $transaction: jest.fn(),
  },
}));
jest.mock("@/src/lib/notify", () => ({}));
jest.mock("@/src/lib/email", () => ({}));
jest.mock("@/src/lib/stripe", () => ({}));
jest.mock("@/src/lib/catalog-cache", () => ({}));

const { adminOrderPage, orderById, orderStats } = OrderResolvers.Query;
const { dashboardMetrics } = DashboardResolvers.Query;
const actor = { userId: "staff" };
const page = { page: 2, status: "PENDING", search: "#ab12cd" };

beforeEach(() => {
  jest.resetAllMocks();
  prisma.user.findUnique.mockResolvedValue({ role: "ADMIN", emailVerified: true });
  prisma.$transaction.mockImplementation(operations => Promise.all(operations));
});

test.each([
  [null, null], ["buyer", { role: "USER", emailVerified: true }], ["staff", { role: "ADMIN", emailVerified: false }],
])("rejects order and dashboard reads without verified admin access (%s)", async (userId, user) => {
  prisma.user.findUnique.mockResolvedValue(user);
  await expect(adminOrderPage(null, page, { userId })).rejects.toThrow();
  await expect(dashboardMetrics(null, {}, { userId })).rejects.toThrow();
  await expect(orderStats(null, {}, { userId })).rejects.toThrow();
  expect(prisma.order.findMany).not.toHaveBeenCalled();
  expect(prisma.order.count).not.toHaveBeenCalled();
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test("invalid pages and periods fail before any business reads", async () => {
  for (const number of [0, 1.1, 1_000_001]) {
    await expect(adminOrderPage(null, { ...page, page: number }, actor)).rejects.toThrow();
  }
  await expect(adminOrderPage(null, { ...page, search: "a".repeat(121) }, actor)).rejects.toThrow();
  await expect(dashboardMetrics(null, { timeRange: 91 }, actor)).rejects.toThrow();
  expect(prisma.order.findMany).not.toHaveBeenCalled();
  expect(prisma.order.aggregate).not.toHaveBeenCalled();
});

test("order pagination filters, sorts and counts the same records without requesting private contact fields", async () => {
  prisma.order.findMany.mockResolvedValue([{ id: "fixture-ab12cd" }]);
  prisma.order.count.mockResolvedValue(11);
  expect(await adminOrderPage(null, page, actor)).toEqual({ total: 11, rows: [{ id: "fixture-ab12cd" }] });
  const [{ where, select, take, skip, orderBy }] = prisma.order.findMany.mock.calls[0];
  expect([take, skip, orderBy]).toEqual([10, 10, [{ createdAt: "desc" }, { id: "desc" }]]);
  expect(where.status).toBe("PENDING");
  expect(where.AND[0].OR[0]).toEqual({ id: { contains: "ab12cd", mode: "insensitive" } });
  expect(prisma.order.count).toHaveBeenCalledWith({ where });
  expect(Object.keys(select).sort()).toEqual(["createdAt", "deliveryDate", "firstName", "id", "lastName", "paymentMethod", "paymentStatus", "status", "totalAmount"]);
});

test("only administrators load gallery URLs, guest lookup still requires matching email", async () => {
  const fixture = { id: "fixture", userId: null, email: "guest@example.test" };
  prisma.order.findUnique.mockResolvedValue(fixture);
  await orderById(null, { id: fixture.id }, actor);
  expect(prisma.order.findUnique.mock.calls[0][0].include.items.include.product.include.images.select).toEqual({ url: true });
  await orderById(null, fixture, { userId: null });
  expect(prisma.order.findUnique.mock.calls[1][0].include.items.include.product).toBe(true);
  await expect(orderById(null, { id: fixture.id }, { userId: null })).rejects.toThrow("Order not found");
});

test("order revenue excludes unpaid and cancelled orders", async () => {
  prisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: 0 } });
  await orderStats(null, {}, actor);
  expect(prisma.order.aggregate.mock.calls[0][0].where).toEqual({ paymentStatus: "PAID", status: { not: "CANCELLED" } });
});

test("dashboard uses the order contact, historical price and total, and comparable paid periods", async () => {
  const sample = {
    status: "PENDING", totalAmount: 171.45, createdAt: new Date(),
    items: [{ quantity: 1, price: 149, product: { id: "perfume", name: "Sample", price: 999 } }],
  };
  prisma.order.findMany.mockResolvedValue([
    { ...sample, id: "one", firstName: "Guest", lastName: "Buyer", user: null },
    { ...sample, id: "two", firstName: "زائر", lastName: "المتجر", user: { id: "u", firstName: "Other" } },
    { ...sample, id: "three", user: { id: "u", firstName: "Account" } },
    { ...sample, id: "four", user: null },
  ]);
  prisma.order.aggregate.mockResolvedValueOnce({ _sum: { totalAmount: 20 }, _count: { _all: 2 } })
    .mockResolvedValueOnce({ _sum: { totalAmount: 10 } });
  prisma.order.count.mockResolvedValueOnce(4).mockResolvedValueOnce(0).mockResolvedValueOnce(1).mockResolvedValue(0);
  prisma.$queryRaw.mockResolvedValue([{ id: "perfume", name: "Sample", units: 2n, value: 298 }]);
  prisma.paymentRefund.aggregate.mockResolvedValue({ _sum: { amountMinor: 225 } });
  const data = await dashboardMetrics(null, { timeRange: 30 }, actor);
  expect(data).toMatchObject({
    totalRevenue: 20, paidOrders: 2, paidCouponOrders: 1, averagePaidOrderValue: 10,
    confirmedRefundAmount: 2.25, ordersGrowth: null, revenueGrowth: 100, customersGrowth: null, productsGrowth: null,
  });
  expect(data.recentOrders.map(o => o.customer.name)).toEqual(["Guest Buyer", "زائر المتجر", "Account", "Guest customer"]);
  expect(data.recentOrders[0].customer.id).not.toBe(data.recentOrders[3].customer.id);
  expect(data.recentOrders[0]).toMatchObject({ total: 171.45, items: [{ product: { price: 149 } }] });
  expect(data.topProducts[0]).toMatchObject({ sales: 2, revenue: 298 });
  const [current, previous] = prisma.order.aggregate.mock.calls.map(([query]) => query.where);
  expect(current).toMatchObject({ paymentStatus: "PAID", status: { not: "CANCELLED" } });
  expect(current.createdAt.gte - previous.createdAt.gte).toBe(30 * 86400000);
  expect(prisma.order.count.mock.calls[2][0].where).toEqual({ ...current, couponUsage: { isNot: null } });
  expect(prisma.order.findMany.mock.calls[0][0].where.createdAt).toEqual(current.createdAt);
  expect(prisma.user.count).toHaveBeenCalledWith({ where: { role: { in: ["USER", "GUEST"] } } });
});
