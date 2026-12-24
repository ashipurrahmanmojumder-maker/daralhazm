import { toAedMinorUnits } from "./checkout-money";

type ProductNumbers = {
  price: number;
  compareAtPrice: number;
  quantity: number;
  lowStockThreshold: number;
};

export function validStock(value: number) {
  return Number.isInteger(value) && value >= 0 && value <= 2_147_483_647;
}

export function productNumberErrors(fields: Partial<ProductNumbers>) {
  const errors: Partial<Record<keyof ProductNumbers, string>> = {};
  if (fields.price !== undefined && (!Number.isFinite(fields.price) || !(toAedMinorUnits(fields.price) ?? 0))) {
    errors.price = "Enter a positive AED price with at most two decimal places.";
  }
  if (fields.compareAtPrice !== undefined && (!Number.isFinite(fields.compareAtPrice) ||
      toAedMinorUnits(fields.compareAtPrice) === null ||
      (fields.compareAtPrice !== 0 && (fields.price === undefined || fields.compareAtPrice <= fields.price)))) {
    errors.compareAtPrice = "Leave blank or enter a higher price with at most two decimal places.";
  }
  if (fields.quantity !== undefined && !validStock(fields.quantity)) {
    errors.quantity = "Enter a whole stock quantity of zero or more.";
  }
  if (fields.lowStockThreshold !== undefined && !validStock(fields.lowStockThreshold)) {
    errors.lowStockThreshold = "Enter a whole threshold of zero or more.";
  }
  return errors;
}

// Old listings sometimes stored the regular price twice. Leave the record
// alone until the administrator actually changes the pricing pair.
export function editorComparison(price: number, comparison: number) {
  return comparison === price ? 0 : comparison;
}

export function changedProductFields<T extends { price: number; compareAtPrice: number }>(original: T, next: T) {
  const changes: Partial<T> = {};
  for (const key of Object.keys(next) as (keyof T)[]) {
    if (JSON.stringify(original[key]) !== JSON.stringify(next[key])) changes[key] = next[key];
  }
  if (changes.price !== undefined || changes.compareAtPrice !== undefined) {
    changes.price = next.price;
    changes.compareAtPrice = next.compareAtPrice;
  }
  return changes;
}

type Stock = { status: string; quantity: number; trackQuantity: boolean; lowStockThreshold: number };

export function lowStock(product: Stock) {
  return product.status === "active" && product.trackQuantity && product.quantity <= product.lowStockThreshold;
}

export function matchesProductStatus(product: Stock, filter: string) {
  if (filter === "out-of-stock") return product.quantity <= 0;
  if (filter === "low-stock") return lowStock(product);
  return filter === "all" || product.status === filter;
}
