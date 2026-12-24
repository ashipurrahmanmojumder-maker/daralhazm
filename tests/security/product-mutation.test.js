jest.mock("@/src/lib/db", () => ({prisma: { product: { findUnique: jest.fn() }, $transaction: jest.fn() }}));
jest.mock("@/src/lib/isAdmin", () => ({isAdmin: jest.fn(async () => ({role: "ADMIN"})), validateAdmin: jest.fn()}));
jest.mock("@/src/lib/catalog-cache", () => ({invalidateProducts: jest.fn()}));
jest.mock("@/src/lib/product-gallery-db", () => ({saveProductGallery: jest.fn(), productImageOrder: []}));

import { prisma } from "@/src/lib/db";
import { ProductResolvers } from "@/src/modules/product/productResolvers";

const expected = {id: "existing-product", quantity: 5, updatedAt: "1798000000000"};
const context = {userId: "test-admin"};
const {createProduct, updateProduct} = ProductResolvers.Mutation;
let product;
beforeEach(() => {
  jest.clearAllMocks();
  product = {create: jest.fn(), findUniqueOrThrow: jest.fn(), update: jest.fn()};
  prisma.product.findUnique.mockResolvedValue(null);
  prisma.$transaction.mockImplementation(callback => callback({product}));
  product.create.mockImplementation(async ({data}) => ({id: data.id}));
  product.findUniqueOrThrow.mockImplementation(async ({where}) => ({id: where.id}));
  product.update.mockResolvedValue({id: "existing-product", images: []});
});

test("create generates an ID when omitted and preserves a caller-supplied ID", async () => {
  const generated = await createProduct(null, {data: {slug: "one"}}, context);
  expect(generated.id).toMatch(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i);
  await expect(createProduct(null, {data: {slug: "two", id: "legacy-sku"}}, context))
    .resolves.toEqual({id: "legacy-sku"});
});

test.each([null, "", "  ", " sku "])("create rejects invalid explicit ID %p before a write", async id => {
  await expect(createProduct(null, {data: {slug: "one", id}}, context))
    .rejects.toMatchObject({extensions: {code: "BAD_USER_INPUT"}});
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test.each([undefined, "submitted-id"])("update targets the slug and preserves the existing ID with input %p", async id => {
  await expect(updateProduct(null, {slug: "one", expected, data: {id, quantity: 3}}, context))
    .resolves.toEqual({id: "existing-product"});
  expect(product.update.mock.calls[0][0]).toMatchObject({where: {slug: "one", id: expected.id, updatedAt: new Date(Number(expected.updatedAt)), quantity: 5}, data: {quantity: 3}});
  expect(product.update.mock.calls[0][0].data).not.toHaveProperty("id");
});

test("required-field database errors become sanitized validation errors", async () => {
  product.create.mockRejectedValue(Object.assign(new Error("private database detail"), {code: "P2011"}));
  await expect(createProduct(null, {data: {slug: "one"}}, context))
    .rejects.toMatchObject({message: "Complete all required product fields.", extensions: {code: "BAD_USER_INPUT"}});
  product.update.mockRejectedValue(Object.assign(new Error("private database detail"), {code: "P2011"}));
  await expect(updateProduct(null, {slug: "one", data: {}}, context))
    .rejects.toMatchObject({message: "Complete all required product fields.", extensions: {code: "BAD_USER_INPUT"}});
});

test.each([{quantity: 10}, {trackQuantity: false}, {status: "active"}, {lowStockThreshold: 4},
  {price: 120, compareAtPrice: 0}])("blind inventory edits are rejected for %j", async data => {
  await expect(updateProduct(null, {slug: "one", data}, context))
    .rejects.toMatchObject({extensions: {code: "BAD_USER_INPUT"}});
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test.each([{quantity: -1, trackQuantity: false}, {lowStockThreshold: -2}, {quantity: 1.5},
  {price: 1.004, compareAtPrice: 0}, {price: 1, compareAtPrice: 1},
  {price: 20, compareAtPrice: 10}, {price: 0, compareAtPrice: 0}, {compareAtPrice: 20}])(
  "rejects invalid inventory or prices before catalog writes %j", async data => {
    await expect(updateProduct(null, {slug: "one", data, expected}, context))
      .rejects.toMatchObject({extensions: {code: "BAD_USER_INPUT"}});
    await expect(createProduct(null, {data: {slug: "one", ...data}}, context))
      .rejects.toMatchObject({extensions: {code: "BAD_USER_INPUT"}});
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

test("an unrelated name edit preserves a concurrent sale and does not stamp client metadata", async () => {
  const live = {id: expected.id, quantity: 4, status: "archived"};
  product.update.mockImplementationOnce(async ({data}) => Object.assign(live, data));
  await updateProduct(null, {slug: "one", expected, data: {name: "عود", updatedAt: "old", createdAt: "old"}}, context);
  const write = product.update.mock.calls[0][0];
  expect(write.where).toEqual({slug: "one", id: expected.id});
  expect(live).toMatchObject({quantity: 4, name: "عود", status: "archived"});
  expect(live).not.toHaveProperty("updatedAt");
  expect(live).not.toHaveProperty("createdAt");
});

test.each(["P2025", "P2034"])("a stale stock edit reports a safe reload conflict (%s)", async code => {
  product.update.mockRejectedValueOnce(Object.assign(new Error("private detail"), {code}));
  await expect(updateProduct(null, {slug: "one", expected, data: {quantity: 2}}, context))
    .rejects.toMatchObject({message: expect.stringMatching(/Reload/), extensions: {code: "CONFLICT"}});
  expect(product.findUniqueOrThrow).not.toHaveBeenCalled();
});

test("products used by local sales cannot be hard-deleted even without online orders", async () => {
  product.delete = jest.fn(async ({where}) => {
    if (where.SalesItem?.none) throw Object.assign(new Error("protected"), {code: "P2025"});
    return {id: "lost"};
  });
  await expect(ProductResolvers.Mutation.deleteProduct(null, {slug: "one"}, context)).rejects.toThrow(/Archive/);
  expect(product.delete).toHaveBeenCalledWith({where: {slug: "one", OrderItem: {none: {}}, SalesItem: {none: {}}}});
});
