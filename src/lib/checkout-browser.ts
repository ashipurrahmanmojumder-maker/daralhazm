import type { CartItem } from "@/src/types";

export const checkoutAttemptStorageKey = "daralhazm:checkout-attempt";
export const stripeCartStorageKey = "daralhazm:stripe-cart";

export function checkoutCartSnapshot(items: CartItem[]) {
  return JSON.stringify(items.map(({ product, quantity }) => [product.id, product.price, quantity]));
}
