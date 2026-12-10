import { redis } from "./redis";

export const catalogKeys = {
  products: "catalog:v1:products",
  featured: "catalog:v1:products:featured",
  standard: "catalog:v1:products:standard",
  categories: "catalog:v1:categories",
  subcategories: "catalog:v1:subcategories",
  collection: "catalog:v1:collection",
};

export async function readCatalog<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  try {
    const cached = await redis.get<T>(key);
    if (cached !== null) return cached;
  } catch {
    // Catalog reads can continue from PostgreSQL during a cache outage.
  }

  const value = await load();
  try {
    await redis.set(key, value, { ex: ttlSeconds });
  } catch {
    // The database result is authoritative.
  }
  return value;
}

export async function invalidateCatalog(...keys: string[]) {
  try {
    await redis.del(...keys);
  } catch {
    // Short TTLs bound stale storefront data after an invalidation failure.
    console.warn("Public catalog cache invalidation unavailable");
  }
}

export function invalidateProducts() {
  return invalidateCatalog(catalogKeys.products, catalogKeys.featured, catalogKeys.standard);
}
