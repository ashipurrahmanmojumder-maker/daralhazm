import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem, Product } from "../types";
import type { Coupon } from "../types/coupon";
import { trackItems } from "../lib/analytics/browser";

type AddItemResult = {
  success: boolean;
  message: string;
};
interface CartStore {
  items: CartItem[];
  appliedCoupon: Coupon | null;
  couponDiscount: number;
  addItem: (product: Product, quantity?: number) => AddItemResult;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number, availableQuantity?: number) => void;
  clearCart: () => void;
  getTotalItems: () => number;
  getTotalPrice: () => number;
  applyCoupon: (coupon: Coupon) => void;
  removeCoupon: () => void;
  getDiscountedTotal: () => number;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      appliedCoupon: null,
      couponDiscount: 0,

      addItem: (product, quantity = 1) => {
        if (product.id.startsWith("preview-")) {
          return {
            success: false,
            message: "Development preview items cannot be purchased.",
          };
        }

        if (!Number.isSafeInteger(quantity) || quantity < 1) {
          return { success: false, message: "Enter a positive whole-number quantity." };
        }
        if (!Number.isSafeInteger(product.quantity) || product.quantity < 0) {
          return { success: false, message: "Stock availability could not be verified." };
        }

        let result = { success: true, message: "Item added to cart" };

        set((state) => {
          const existingItem = state.items.find(
            (item) => item.product.id === product.id
          );

          if (existingItem) {
            const newQuantity = existingItem.quantity + quantity;

            if (!Number.isSafeInteger(existingItem.quantity) || existingItem.quantity < 1 ||
                !Number.isSafeInteger(newQuantity)) {
              result = { success: false, message: "Remove the invalid cart item and add it again." };
              return state;
            }

            if (newQuantity > product.quantity) {
              result = {
                success: false,
                message: `Only ${product.quantity} items available in stock.`,
              };
              return state; // return previous state
            }

            return {
              appliedCoupon: null,
              couponDiscount: 0,
              items: state.items.map((item) =>
                item.product.id === product.id
                  ? { ...item, product: { ...item.product, quantity: product.quantity }, quantity: newQuantity }
                  : item
              ),
            };
          }

          if (quantity > product.quantity) {
            result = {
              success: false,
              message: `Only ${product.quantity} items available in stock.`,
            };
            return state;
          }

          return {
            items: [...state.items, { product, quantity }],
            appliedCoupon: null,
            couponDiscount: 0,
          };
        });

        if (result.success) trackItems("add_to_cart", [{ product, quantity }]);
        return result;
      },

      removeItem: (productId) => {
        const removed = get().items.find(item => item.product.id === productId);
        set((state) => ({
          appliedCoupon: null,
          couponDiscount: 0,
          items: state.items.filter((item) => item.product.id !== productId),
        }));
        if (removed) trackItems("remove_from_cart", [removed]);
      },

      updateQuantity: (productId, quantity, availableQuantity) => {
        if (!Number.isSafeInteger(quantity) || quantity < 0) return;
        // Preserve the existing explicit zero-to-remove behavior.
        if (quantity === 0) {
          get().removeItem(productId);
          return;
        }

        const previous = get().items.find(item => item.product.id === productId);
        if (!previous || previous.product.id.startsWith("preview-")) return;
        const stock = availableQuantity ?? previous.product.quantity;
        if (!Number.isSafeInteger(stock) || stock < 0 || quantity > stock) return;
        set((state) => ({
          appliedCoupon: null,
          couponDiscount: 0,
          items: state.items.map((item) =>
            item.product.id === productId ? { ...item, product: { ...item.product, quantity: stock }, quantity } : item
          ),
        }));
        const delta = previous ? quantity - previous.quantity : 0;
        if (previous && delta) trackItems(delta > 0 ? "add_to_cart" : "remove_from_cart",
          [{ product: previous.product, quantity: Math.abs(delta) }]);
      },

      clearCart: () => {
        set({ items: [], appliedCoupon: null, couponDiscount: 0 });
      },

      getTotalItems: () => {
        return get().items.reduce((total, item) => total + item.quantity, 0);
      },

      getTotalPrice: () => {
        return get().items.reduce(
          (total, item) => total + item.product.price * item.quantity,
          0
        );
      },

      applyCoupon: (coupon) => {
        const total = get().getTotalPrice();
        let discount = 0;

        if (coupon.discountType === "PERCENTAGE") {
          discount = (total * coupon.discountValue) / 100;
          if (coupon.maximumDiscount && discount > coupon.maximumDiscount) {
            discount = coupon.maximumDiscount;
          }
        } else if (coupon.discountType === "FIXED_AMOUNT") {
          discount = coupon.discountValue;
        } else if (coupon.discountType === "FREE_SHIPPING") {
          // Free shipping will be handled in checkout calculations
          discount = 0;
        }

        set({
          appliedCoupon: coupon,
          couponDiscount: Math.min(discount, total), // Don't exceed total amount
        });
      },

      removeCoupon: () => {
        set({ appliedCoupon: null, couponDiscount: 0 });
      },

      getDiscountedTotal: () => {
        const total = get().getTotalPrice();
        return Math.max(0, total - get().couponDiscount);
      },
    }),
    {
      name: "cart-storage",
      skipHydration: true,
    }
  )
);
