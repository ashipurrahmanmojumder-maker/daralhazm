import { changedProductFields, editorComparison, matchesProductStatus, productNumberErrors } from "@/src/lib/product-inventory";

const product = {
  name: "Oud", price: 100, compareAtPrice: 0, status: "active", quantity: 5,
  trackQuantity: true, lowStockThreshold: 3, images: [{url: "/image.webp"}],
};

test.each(["Oud perfume", "عطر العود"])("a title-only edit sends only the title %s", name => {
  const original = {...product, compareAtPrice: editorComparison(100, 100)};
  expect(productNumberErrors(original)).toEqual({});
  expect(changedProductFields(original, {...original, name, images: [{...original.images[0]}]})).toEqual({name});
  expect(changedProductFields(original, {...original, quantity: 0})).toEqual({quantity: 0});
});

test("a price edit sends a consistent price pair and preserves genuine discounts", () => {
  expect(editorComparison(100, 120)).toBe(120);
  expect(changedProductFields(product, {...product, price: 90})).toEqual({price: 90, compareAtPrice: 0});
  expect(changedProductFields(product, {...product, compareAtPrice: 120})).toEqual({price: 100, compareAtPrice: 120});
  expect(changedProductFields(product, product)).toEqual({});
});

test("availability is separate from publishing and low-stock alerts follow dashboard thresholds", () => {
  const empty = {...product, quantity: 0};
  expect(matchesProductStatus(empty, "out-of-stock")).toBe(true);
  expect(matchesProductStatus(empty, "active")).toBe(true);
  expect(matchesProductStatus(product, "out-of-stock")).toBe(false);
  expect(matchesProductStatus(product, "low-stock")).toBe(false);
  expect(matchesProductStatus({...product, lowStockThreshold: 5}, "low-stock")).toBe(true);
  expect(matchesProductStatus({...empty, trackQuantity: false}, "low-stock")).toBe(false);
  expect(matchesProductStatus({...empty, status: "archived"}, "low-stock")).toBe(false);
  expect(matchesProductStatus({...empty, status: "archived"}, "archived")).toBe(true);
});
