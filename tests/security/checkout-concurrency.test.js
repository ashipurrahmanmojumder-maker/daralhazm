jest.mock("@/src/lib/db", () => ({ prisma: {
  order: { findUnique: jest.fn() }, product: { findMany: jest.fn() },
  paymentSetting: { findFirst: jest.fn() }, storeSettings: { findFirst: jest.fn() },
  coupon: { findUnique: jest.fn() }, promotion: { findFirst: jest.fn() },
  $transaction: jest.fn(),
} }));
jest.mock("@/src/lib/stripe", () => ({
  getStripe: jest.fn(() => ({})), getStripeWebhookSecret: jest.fn(() => "fixture"),
}));
jest.mock("@/src/lib/order-lifecycle", () => ({
  paymentLifecycleEnabled: () => true, checkoutExpiry: () => 2000000000,
}));
jest.mock("@/src/lib/catalog-cache", () => ({ invalidateProducts: jest.fn() }));
jest.mock("@/src/lib/durable-order", () => ({ queueOrderEmail: jest.fn() }));
jest.mock("@/src/lib/isAdmin", () => ({}));
jest.mock("@/src/lib/notify", () => ({}));
jest.mock("@/src/lib/email", () => ({}));

import { createSchema, createYoga } from "graphql-yoga";
import { prisma } from "@/src/lib/db";
import { OrderResolvers } from "@/src/modules/order/orderResolvers";

const keyA = "b61dc12f-96f0-46f1-a3ff-867e66b15c8e";
const keyB = "426e1bc3-211a-477f-b76c-a9671eb4ab3a";
function order(key, couponCode) {
  return OrderResolvers.Mutation.createOrder(null, { input: {
    checkoutAttemptId: key, paymentMethod: "STRIPE", couponCode, email: "fixture@example.com",
    items: [{ productId: "perfume", quantity: 1, price: 135 }],
  } }, { userId: "fixture-customer" });
}

// Both first attempts read the same stock version. The fixture publishes each
// transaction's staged writes only upon commit, as PostgreSQL does.
function concurrentStock(initialStock) {
  let stock = initialStock;
  let version = 0;
  let arrivals = 0;
  let release;
  const bothReady = new Promise(resolve => { release = resolve; });
  const orders = new Map();
  const reservations = [];
  prisma.order.findUnique.mockImplementation(async ({ where }) => orders.get(where.id));
  prisma.$transaction.mockImplementation(async (callback, options) => {
    expect(options.isolationLevel).toBe("Serializable");
    const readVersion = version;
    let remaining = stock;
    let created;
    let stagedReservations = [];
    const result = await callback({
      product: { updateMany: async ({ where, data }) => {
        if (remaining < where.quantity.gte) return { count: 0 };
        remaining -= data.quantity.decrement;
        return { count: 1 };
      } },
      order: { create: async ({ data }) => {
        created = { id: data.id, items: [{ id: data.id + "-line", quantity: 1 }] };
        return created;
      } },
      inventoryReservation: { createMany: async ({ data }) => { stagedReservations = data; } },
      notification: { create: async () => {} },
    });
    arrivals++;
    if (arrivals <= 2) {
      if (arrivals === 2) release();
      await bothReady;
    }
    if (readVersion !== version) throw Object.assign(new Error("fixture serialization failure"), { code: "P2034" });
    version++;
    stock = remaining;
    orders.set(created.id, created);
    reservations.push(...stagedReservations);
    return result;
  });
  return () => ({ stock, orders: orders.size, reservations: reservations.length });
}

const previousUrl = process.env.NEXT_PUBLIC_URL;
beforeEach(() => {
  jest.resetAllMocks();
  require("@/src/lib/stripe").getStripe.mockReturnValue({});
  require("@/src/lib/stripe").getStripeWebhookSecret.mockReturnValue("fixture");
  process.env.NEXT_PUBLIC_URL = "http://localhost:3000";
  prisma.paymentSetting.findFirst.mockResolvedValue({ stripeEnabled: true });
  prisma.storeSettings.findFirst.mockResolvedValue({});
  prisma.product.findMany.mockResolvedValue([{ id: "perfume", name: "Perfume", status: "active", price: 135 }]);
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_URL;
  else process.env.NEXT_PUBLIC_URL = previousUrl;
});

test("two simultaneous buyers with sufficient stock each commit one order and one reservation", async () => {
  const state = concurrentStock(2);
  const result = await Promise.all([order(keyA), order(keyB)]);
  expect(result[0].id).not.toBe(result[1].id);
  expect(prisma.$transaction).toHaveBeenCalledTimes(3);
  expect(console.warn).toHaveBeenCalledWith("Checkout database conflict", { code: "P2034", attempt: 1 });
  expect(state()).toEqual({ stock: 0, orders: 2, reservations: 2 });
});

test("checkout rejects a coupon outside the server-side product scope before inventory writes", async () => {
  prisma.coupon.findUnique.mockResolvedValue({
    isActive: true, applicableProducts: ["different-product"], applicableCategories: [],
  });
  await expect(order(keyA, "RESTRICTED")).rejects.toThrow("Discount does not apply to this cart.");
  expect(prisma.$transaction).not.toHaveBeenCalled();
  expect(prisma.promotion.findFirst).not.toHaveBeenCalled();
});

test("checkout rejects category promotions against the authoritative product category", async () => {
  prisma.promotion.findFirst.mockResolvedValue({ scope: "CATEGORY", categories: ["Different category"] });
  await expect(order(keyA, "RESTRICTED")).rejects.toThrow("Discount does not apply to this cart.");
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test("only one buyer gets the last unit and the other gets a visible inventory error", async () => {
  const state = concurrentStock(1);
  const result = await Promise.allSettled([order(keyA), order(keyB)]);
  expect(result.filter(item => item.status === "fulfilled")).toHaveLength(1);
  expect(result.find(item => item.status === "rejected").reason).toMatchObject({
    message: expect.stringMatching(/enough stock.*refresh your cart/i),
    extensions: { code: "CHECKOUT_ITEM_UNAVAILABLE" },
  });
  expect(state()).toEqual({ stock: 0, orders: 1, reservations: 1 });
});

test("concurrent requests with the same checkout key reuse the single committed order", async () => {
  const state = concurrentStock(1);
  const result = await Promise.all([order(keyA), order(keyA)]);
  expect(result[0].id).toBe(result[1].id);
  expect(state()).toEqual({ stock: 0, orders: 1, reservations: 1 });
});

test.each([
  { code: "P2034" }, { code: "P2010", meta: { code: "40P01" } }, { code: "40001" },
])("checkout retries only a bounded number of known aborted transactions (%j)", async error => {
  prisma.$transaction.mockRejectedValue(error);
  await expect(order(keyA)).rejects.toMatchObject({
    message: "Checkout is busy. Please try placing your order again.",
    extensions: { code: "CHECKOUT_BUSY" },
  });
  expect(prisma.$transaction).toHaveBeenCalledTimes(3);
});

test("an ambiguous transaction error is not retried or exposed", async () => {
  prisma.$transaction.mockRejectedValue(Object.assign(new Error("private fixture error"), { code: "P2028" }));
  await expect(order(keyA)).rejects.toThrow("An unexpected error occurred while processing your order.");
  expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  expect(console.warn).not.toHaveBeenCalled();
});

test("GraphQL masks an internal checkout error and exposes the safe sold-out response", async () => {
  const yoga = createYoga({
    schema: createSchema({
      typeDefs: "type Query { submit: ID }",
      resolvers: { Query: { submit: async () => (await order(keyA)).id } },
    }),
    logging: false,
  });
  const request = () => yoga.fetch("http://localhost/graphql?query=%7Bsubmit%7D").then(response => response.json());
  prisma.$transaction.mockRejectedValueOnce(new Error("private fixture data"));
  expect((await request()).errors[0].message).toBe("Unexpected error.");

  prisma.$transaction.mockImplementationOnce(callback => callback({
    product: { updateMany: async () => ({ count: 0 }) },
  }));
  expect((await request()).errors[0]).toMatchObject({
    message: expect.stringMatching(/enough stock.*refresh your cart/i),
    extensions: { code: "CHECKOUT_ITEM_UNAVAILABLE" },
  });
});
