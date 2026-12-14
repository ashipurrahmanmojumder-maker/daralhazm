jest.mock("@/src/lib/db", () => ({prisma: { product: { findUnique: jest.fn() }, $transaction: jest.fn() }}));
jest.mock("@/src/lib/isAdmin", () => ({isAdmin: jest.fn(async () => ({role: "ADMIN"})), validateAdmin: jest.fn()}));
jest.mock("@/src/lib/catalog-cache", () => ({invalidateProducts: jest.fn()}));
jest.mock("@/src/lib/product-gallery-db", () => ({saveProductGallery: jest.fn(), productImageOrder: []}));

import { prisma } from "@/src/lib/db";
import { ProductResolvers } from "@/src/modules/product/productResolvers";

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
  await expect(updateProduct(null, {slug: "one", data: {id, quantity: 3}}, context))
    .resolves.toEqual({id: "existing-product"});
  expect(product.update.mock.calls[0][0]).toMatchObject({where: {slug: "one"}, data: {quantity: 3}});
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
