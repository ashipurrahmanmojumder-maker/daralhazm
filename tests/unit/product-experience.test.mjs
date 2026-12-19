import assert from "node:assert/strict";
import test from "node:test";
import { filterCatalog, fragrancePyramid } from "../../src/lib/product-experience.ts";

const empty = { search: "", category: "", subcategory: "", fragrance: "", price: "", availability: "", sort: "" };
const fixtures = [
  { id: "z", name: "A", category: "OUD", subcategory: "Oil", tags: ["Woody", "Top: Rose"], shortDescription: "", quantity: 0, price: 300, createdAt: "2025-01-01", Review: [{ rating: 5 }] },
  { id: "a", name: "B", category: "Attar", subcategory: "Oil", tags: ["Amber"], shortDescription: "", quantity: 3, price: 299, createdAt: String(Date.parse("2026-01-01")), Review: [{ rating: 2 }, { rating: 3 }] },
];
const filtered = (options) => filterCatalog(fixtures, { ...empty, ...options }).map((p) => p.id);

test("collection, subcategory, fragrance and availability can intersect", () => {
  assert.deepEqual(filtered({ category: "oud-attar", subcategory: "oil", fragrance: "AMBER", availability: "in-stock" }), ["a"]);
  assert.deepEqual(filtered({ category: "oud-attar", fragrance: "woody", availability: "in-stock" }), []);
});
test("sorting uses timestamps and average rating", () => {
  assert.deepEqual(filtered({ sort: "newest" }), ["a", "z"]);
  assert.deepEqual(filtered({ sort: "rating" }), ["z", "a"]);
});
test("adjacent prices do not overlap and searches trim input", () => {
  assert.deepEqual(filtered({ price: "100-300" }), ["a"]);
  assert.deepEqual(filtered({ price: "300-500" }), ["z"]);
  assert.deepEqual(filtered({ search: "  WOODY " }), ["z"]);
});
test("notes require an explicit level and keep authored text", () => {
  assert.deepEqual(fragrancePyramid(["Woody", "Base: Oud", "Top: Rose", "Heart: ", "top: Saffron"]),
    [{ name: "Top", notes: ["Rose", "Saffron"] }, { name: "Base", notes: ["Oud"] }]);
});

test("spray perfumes and attar are separate storefront collections", () => {
  const products = [
    ...fixtures,
    { ...fixtures[1], id: "p", category: "Perfume" },
    { ...fixtures[1], id: "e", category: "EAU DE PARFUM" },
    { ...fixtures[1], id: "x", category: "Extrait de Parfum" },
    { ...fixtures[1], id: "b", category: "Bakhoor" },
    { ...fixtures[1], id: "g", category: "Gift Set" },
  ];
  const ids = (category) => filterCatalog(products, { ...empty, category }).map(p => p.id).sort();
  assert.deepEqual(ids("perfumes"), ["e", "p", "x"]);
  assert.deepEqual(ids("oud-attar"), ["a", "z"]);
  assert.deepEqual(ids("bakhoor"), ["b"]);
  assert.deepEqual(ids("gift-sets"), ["g"]);
});
