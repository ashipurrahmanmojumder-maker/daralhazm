import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Product } from "../types"
import { trackItems } from "../lib/analytics/browser"

interface WishlistStore {
  items: Product[]
  addItem: (product: Product) => void
  removeItem: (productId: string) => void
  isInWishlist: (productId: string) => boolean
  clearWishlist: () => void
  getTotalItems: () => number
}

export const useWishlistStore = create<WishlistStore>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product) => {
        if (get().items.some(item => item.id === product.id)) return;
        set((state) => {
          const exists = state.items.find((item) => item.id === product.id)
          if (exists) return state

          return {
            items: [...state.items, product],
          }
        })
        trackItems("add_to_wishlist", [{ product, quantity: 1 }]);
      },

      removeItem: (productId) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== productId),
        }))
      },

      isInWishlist: (productId) => {
        return get().items.some((item) => item.id === productId)
      },

      clearWishlist: () => {
        set({ items: [] })
      },

      getTotalItems: () => {
        return get().items.length
      },
    }),
    {
      name: "wishlist-storage",
      skipHydration: true,
    },
  ),
)
