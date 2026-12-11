import type { Product } from "@/src/types";

export type CatalogProduct = Product & { createdAt?: string; concentration?: string; size?: string };
export const catalogFields = [
  "id", "name", "slug", "createdAt", "category", "subcategory", "shortDescription",
  "price", "compareAtPrice", "quantity", "images {url altEn altAr}", "featured",
  "status", "tags", "featuredImage", "hasVariants", "Review {rating}",
];

export const collectionOptions = [
  ["perfumes", "Perfumes"], ["oud-attar", "Oud & Attar"],
  ["bakhoor", "Bakhoor"], ["gift-sets", "Gift Sets"],
];
export const categoryAliases: Record<string, string[]> = {
  perfumes: ["perfume", "perfumes", "eau de parfum", "extrait de parfum", "attar"],
  "oud-attar": ["oud", "attar", "oud & attar", "oud and attar"],
  bakhoor: ["bakhoor"],
  "gift-sets": ["discovery set", "luxury gift set", "gift set", "gift sets"],
};
const normalized = (value: string) => value.trim().toLowerCase();
const timestamp = (value = "") => /^\d{11,15}$/.test(value) ? Number(value) : Date.parse(value) || 0;
const average = (product: CatalogProduct) => {
  const reviews = product.Review ?? [];
  return reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : -1;
};
function matchesPrice(price: number, filter: string) {
  switch (filter) {
    case "under-100": return price < 100;
    case "100-300": return price >= 100 && price < 300;
    case "300-500": return price >= 300 && price <= 500;
    case "over-500": return price > 500;
    default: return true;
  }
}
export function filterCatalog(products: CatalogProduct[], query: Record<"search" | "category" | "subcategory" | "fragrance" | "price" | "availability" | "sort", string>) {
  const search = normalized(query.search);
  const category = normalized(query.category);
  const subcategory = normalized(query.subcategory);
  const fragrance = normalized(query.fragrance);
  return products.filter((p) =>
    (!search || [p.name, p.shortDescription, p.category, ...(p.tags ?? [])].some(v => normalized(v ?? "").includes(search))) &&
    (!category || category === "all" || (categoryAliases[category] ?? [category]).includes(normalized(p.category))) &&
    (!subcategory || subcategory === "all" || normalized(p.subcategory ?? "") === subcategory) &&
    (!fragrance || p.tags?.some((tag) => normalized(tag) === fragrance)) &&
    (query.availability !== "in-stock" || p.quantity > 0) &&
    matchesPrice(p.price, query.price),
  ).sort((a, b) => {
    switch (query.sort) {
      case "price-low": return a.price - b.price;
      case "price-high": return b.price - a.price;
      case "newest": return timestamp(b.createdAt) - timestamp(a.createdAt);
      case "rating": return average(b) - average(a);
      default: return Number(b.featured) - Number(a.featured);
    }
  });
}

export function fragrancePyramid(tags: string[]) {
  return (["Top", "Heart", "Base"] as const).flatMap((name) => {
    const notes = tags.flatMap((tag) => {
      const [label, ...rest] = tag.split(":");
      const text = rest.join(":").trim();
      return normalized(label) === name.toLowerCase() && text ? [text] : [];
    });
    return notes.length ? [{ name, notes }] : [];
  });
}
