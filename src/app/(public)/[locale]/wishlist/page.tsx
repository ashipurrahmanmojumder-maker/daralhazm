"use client";

import { useTranslations } from "@/src/i18n/client";


import Link from "@/src/i18n/client";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import ProductCard from "@/src/components/product/ProductCard";
import { useWishlistStore } from "@/src/store/wishlistStore";
import { useCartStore } from "@/src/store/cartStore";

export default function WishlistPage() {
  const t = useTranslations();
  const { items, clearWishlist, removeItem } = useWishlistStore();
  const add = useCartStore((state) => state.addItem);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const products = ready ? items.filter((item) => !item.id.startsWith("preview-")) : [];
  const eligible = products.filter((item) => item.quantity > 0 && !item.hasVariants);
  return <div className="shopping-experience min-h-[65vh] px-5 py-8 sm:px-10 sm:py-12">
    <div className="mx-auto max-w-[82rem]">
      <Link href="/products" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("Browse fragrances")}</Link>
      <h1 className="shopping-title">{t("Wishlist")}</h1>
      {!ready ? <p role="status" className="py-10">{t("Loading your wishlist…")}</p> : products.length === 0
        ? <section className="shopping-panel mt-6 grid justify-items-center gap-4 p-10 text-center">
          <Heart aria-hidden="true" /><h2 className="font-cormorant text-3xl">{t("Your wishlist is empty")}</h2>
          <p className="text-sm">{t("Save fragrances you’d like to revisit.")}</p>
          <Link href="/products" className="shopping-action">{t("Explore fragrances")}</Link>
        </section>
        : <>
          <div className="my-5 flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm">{products.length} {t("saved")} {products.length === 1 ? "fragrance" : t("fragrances")}</p>
            <div className="flex flex-wrap gap-3">
              {eligible.length > 0 && <button type="button" className="shopping-action" onClick={() => {
                let moved = 0;
                for (const product of eligible) if (add(product).success) { removeItem(product.id); moved++; }
                toast[moved ? "success" : "error"](moved ? `${moved} item(s) moved to your bag.` : "These items couldn’t be moved to your bag.");
              }}>{t("Move available items to bag")}</button>}
              <button type="button" className="min-h-11 px-2 text-sm underline" onClick={clearWishlist}>{t("Clear wishlist")}</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
        </>}
    </div>
  </div>;
}
