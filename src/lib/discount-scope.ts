type Line = { id: string; category: string };

export function discountApplies(
  lines: readonly Line[],
  scope: { products?: readonly string[]; categories?: readonly string[] },
) {
  const products = scope.products ?? [];
  const categories = scope.categories ?? [];
  return lines.length > 0 && lines.every(line =>
    (!products.length || products.includes(line.id)) &&
    (!categories.length || categories.includes(line.category)),
  );
}

export function checkoutDiscount(subtotal: number, rule: {
  discountType: string; discountValue: number; maximumDiscount?: number | null;
}) {
  const { discountType, discountValue, maximumDiscount } = rule;
  if (!Number.isFinite(subtotal) || subtotal < 0) return null;
  if (discountType === "FREE_SHIPPING") return { amount: 0, freeShipping: true };
  if (!Number.isFinite(discountValue) || discountValue < 0 ||
      (maximumDiscount != null && (!Number.isFinite(maximumDiscount) || maximumDiscount < 0))) return null;
  if (discountType === "PERCENTAGE" && discountValue <= 100) {
    return { amount: Math.min(subtotal, maximumDiscount ?? subtotal, subtotal * discountValue / 100), freeShipping: false };
  }
  if (discountType === "FIXED_AMOUNT") return { amount: Math.min(subtotal, discountValue), freeShipping: false };
  return null;
}
