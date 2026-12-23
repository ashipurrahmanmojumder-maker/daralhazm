import { GET as report } from "@/src/app/api/dashboard-report/route";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { prisma } from "@/src/lib/db";

jest.mock("@/src/lib/session", () => ({ getSessionUserId: jest.fn() }));
jest.mock("@/src/lib/isAdmin", () => ({ isAdmin: jest.fn() }));
jest.mock("@/src/lib/db", () => ({
  prisma: {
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
  expect(prisma.user.count).not.toHaveBeenCalled();
  expect(prisma.$queryRaw).not.toHaveBeenCalled();
});

test("dashboard report renders a private PDF from database fixtures without a network chart request", async () => {
  getSessionUserId.mockResolvedValue("fixture-admin");
  isAdmin.mockResolvedValue({ role: "ADMIN" });
  prisma.user.count.mockResolvedValue(0);
  prisma.product.count.mockResolvedValue(1);
  prisma.$queryRaw
    .mockResolvedValueOnce([{ name: "Synthetic perfume", sales: 1n, revenue: 135 }])
    .mockResolvedValueOnce([{ slot: 6, orders: 2n, revenue: 156.75 }]);
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(Error("External chart calls are forbidden"));
  try {
    const response = await report(new Request("http://localhost/api/dashboard-report?days=7"));
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(Buffer.from(await response.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");
    expect(prisma.user.count).toHaveBeenCalledWith({ where: { role: { in: ["USER", "GUEST"] } } });
    expect(prisma.product.count).toHaveBeenCalledWith({ where: { status: "active" } });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    const [[products, start, end], [daily, origin, stride, from, to]] = prisma.$queryRaw.mock.calls;
    for (const sql of [products, daily]) {
      expect(sql.join("?")).toContain(`o."paymentStatus" = 'PAID' AND o.status <> 'CANCELLED'`);
      expect(sql.join("?")).toContain('o."createdAt" >= ? AND o."createdAt" <= ?');
    }
    expect(start.toISOString()).toMatch(/T20:00:00.000Z$/);
    expect([from, to, origin, stride]).toEqual([start, end, start.getTime(), 86400000]);
    expect(network).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
  }
});
