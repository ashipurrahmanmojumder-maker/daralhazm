import { salesResolvers } from "@/src/modules/sales/salesResovers";
import { prisma } from "@/src/lib/db";
import { validateAdmin } from "@/src/lib/isAdmin";

jest.mock("@/src/lib/db", () => ({ prisma: { $transaction: jest.fn() } }));
jest.mock("@/src/lib/isAdmin", () => ({ validateAdmin: jest.fn() }));
jest.mock("@/src/lib/catalog-cache", () => ({ invalidateProducts: jest.fn() }));

const tx = { product: { findMany: jest.fn(), updateMany: jest.fn() }, sales: { create: jest.fn() } };
const sale = { subtotal: 135, vat: 6.75, grandTotal: 141.75, discount: 0, paymentMethod: "CASH",
  CashRecived: 150, items: [{ productId: "perfume", quantity: 1 }] };
const run = args => salesResolvers.Mutation.createSale(null, args, { userId: "fixture-admin" });
beforeEach(() => {
  jest.resetAllMocks();
  prisma.$transaction.mockImplementation(fn => fn(tx));
  tx.product.findMany.mockResolvedValue([{ id: "perfume", quantity: 1, price: 135, status: "active" }]);
  tx.product.updateMany.mockResolvedValue({ count: 1 });
  tx.sales.create.mockResolvedValue({ id: "fixture-sale" });
});

test("unauthorized, negative, and duplicate sale quantities cannot reach inventory", async () => {
  validateAdmin.mockRejectedValueOnce(Error("Forbidden"));
  await expect(run(sale)).rejects.toThrow("Forbidden");
  await expect(run({ ...sale, items: [{ productId: "perfume", quantity: -1 }] })).rejects.toThrow(/positive quantity/);
  await expect(run({ ...sale, items: [...sale.items, ...sale.items] })).rejects.toThrow(/one positive/);
  expect(prisma.$transaction).not.toHaveBeenCalled();
});
test("stale prices and underpaid cash cannot be recorded", async () => {
  await expect(run({ ...sale, subtotal: 120 })).rejects.toThrow(/totals changed/);
  await expect(run({ ...sale, CashRecived: 100 })).rejects.toThrow(/totals changed/);
  expect(tx.product.updateMany).not.toHaveBeenCalled();
});
test("a concurrent inventory change prevents the sale and the winning sale uses server prices", async () => {
  tx.product.updateMany.mockResolvedValueOnce({ count: 0 });
  await expect(run(sale)).rejects.toThrow(/insufficient quantity/i);
  expect(tx.sales.create).not.toHaveBeenCalled();
  await expect(run(sale)).resolves.toEqual({ id: "fixture-sale" });
  expect(tx.product.updateMany).toHaveBeenCalledWith({
    where: { id: "perfume", status: "active", price: 135, quantity: { gte: 1 } }, data: { quantity: { decrement: 1 } },
  });
  expect(tx.sales.create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ subtotal: 135, grandTotal: 141.75, vat: 6.75 }),
  }));
});

test.each(["archived", "draft"])("a %s product cannot be sold even with enough stock", async status => {
  tx.product.findMany.mockResolvedValueOnce([{id: "perfume", price: 135, quantity: 10, status}]);
  await expect(run(sale)).rejects.toThrow(/no longer available/);
  expect(tx.product.updateMany).not.toHaveBeenCalled();
  expect(tx.sales.create).not.toHaveBeenCalled();
});

test("sold out stock cannot reach the inventory write", async () => {
  tx.product.findMany.mockResolvedValueOnce([{id: "perfume", price: 135, quantity: 0, status: "active"}]);
  await expect(run(sale)).rejects.toThrow(/Insufficient quantity/);
  expect(tx.product.updateMany).not.toHaveBeenCalled();
  expect(tx.sales.create).not.toHaveBeenCalled();
});

test("a later line becoming unavailable aborts the entire multi-item transaction", async () => {
  const inventory = {a: 3, b: 2};
  prisma.$transaction.mockImplementationOnce(async callback => {
    const pending = {...inventory};
    tx.product.findMany.mockResolvedValueOnce(Object.entries(pending).map(([id, quantity]) =>
      ({id, quantity, price: 67.5, status: "active"})));
    tx.product.updateMany.mockImplementation(async ({where, data}) => {
      if (where.id === "b" && where.status === "active") return {count: 0};
      pending[where.id] -= data.quantity.decrement;
      return {count: 1};
    });
    const result = await callback(tx);
    Object.assign(inventory, pending);
    return result;
  });
  await expect(run({...sale, items: ["a", "b"].map(productId => ({productId, quantity: 1}))}))
    .rejects.toThrow(/insufficient quantity/i);
  expect(tx.product.updateMany).toHaveBeenCalledTimes(2);
  expect(tx.sales.create).not.toHaveBeenCalled();
  expect(inventory).toEqual({a: 3, b: 2});
});
