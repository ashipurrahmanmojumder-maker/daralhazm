"use client";

import { useEffect } from "react";
import { useCartStore } from "@/src/store/cartStore";
import { useWishlistStore } from "@/src/store/wishlistStore";

export default function StorefrontStateHydration() {
  useEffect(() => {
    if (!useCartStore.persist.hasHydrated()) void useCartStore.persist.rehydrate();
    if (!useWishlistStore.persist.hasHydrated()) void useWishlistStore.persist.rehydrate();
  }, []);
  return null;
}
