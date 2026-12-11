import { GET as report } from "@/src/app/api/dashboard-report/route";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { prisma } from "@/src/lib/db";

jest.mock("@/src/lib/session", () => ({ getSessionUserId: jest.fn() }));
jest.mock("@/src/lib/isAdmin", () => ({ isAdmin: jest.fn() }));
jest.mock("@/src/lib/db", () => ({
  prisma: {
    order: { aggregate: jest.fn(), count: jest.fn(), findMany: jest.fn() },
    user: { count: jest.fn() }, product: { count: jest.fn() }, $queryRaw: jest.fn(),
  },
}));

test("private dashboard PDFs authorize before loading report data and enforce the supported range", async () => {
  const request = days => new Request(`http://localhost/api/dashboard-report?days=${days}`);
  getSessionUserId.mockResolvedValueOnce(null).mockResolvedValue("fixture-account");
  isAdmin.mockResolvedValueOnce({ role: "USER" }).mockResolvedValue({ role: "ADMIN" });
  expect((await report(request(7))).status).toBe(401);
  expect((await report(request(7))).status).toBe(403);
  expect((await report(request(900))).status).toBe(400);
  expect(prisma.order.aggregate).not.toHaveBeenCalled();
});

test("dashboard report renders a private PDF from database fixtures without a network chart request", async () => {
  getSessionUserId.mockResolvedValue("fixture-admin");
  isAdmin.mockResolvedValue({ role: "ADMIN" });
  prisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: 156.75 } });
  prisma.order.count.mockResolvedValue(1);
  prisma.user.count.mockResolvedValue(0);
  prisma.product.count.mockResolvedValue(1);
  prisma.order.findMany.mockResolvedValue([
    { totalAmount: 156.75, paymentStatus: "PAID", status: "PROCESSING" },
    { totalAmount: 80, paymentStatus: "PENDING", status: "PENDING" },
  ]);
  prisma.$queryRaw.mockResolvedValue([{ name: "Synthetic perfume", sales: 1n, revenue: 135 }]);
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(Error("External chart calls are forbidden"));
  try {
    const response = await report(new Request("http://localhost/api/dashboard-report?days=7"));
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(Buffer.from(await response.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");
    expect(prisma.order.aggregate).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ paymentStatus: "PAID", status: { not: "CANCELLED" } }),
    }));
    expect(network).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
  }
});
