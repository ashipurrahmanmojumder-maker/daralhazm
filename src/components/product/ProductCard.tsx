"use client";

import { memo, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import type { Product } from "../../types";
import { formatPrice } from "../../lib/utils";
import { useCartStore } from "../../store/cartStore";
import { useWishlistStore } from "../../store/wishlistStore";
import { toast } from "sonner";

type PerfumeProduct = Product & {
  concentration?: string;
  size?: string;
};

interface ProductCardProps {
  product: PerfumeProduct;
  index?: number;
  viewMode?: string;
  previewMode?: boolean;
  priority?: boolean;
}

const ProductCard = memo(
  ({ product, previewMode = false, priority = false }: ProductCardProps) => {
    const addItem = useCartStore((state) => state.addItem);
    const {
      addItem: addToWishlist,
      removeItem: removeFromWishlist,
      isInWishlist,
    } = useWishlistStore();

    const isWishlisted = isInWishlist(product.id);
    const imageUrl =
      product.images?.[product.featuredImage || 0]?.url ||
      product.images?.[0]?.url ||
      "/images/perfume-editorial.svg";
    const validImageUrl =
      imageUrl.startsWith("/") || imageUrl.startsWith("https://")
        ? imageUrl
        : "/images/perfume-editorial.svg";

    const handleAddToCart = useCallback(() => {
      const result = addItem(product);
      toast[result.success ? "success" : "error"](result.message);
    }, [addItem, product]);

    const handleWishlistToggle = useCallback(() => {
      if (isWishlisted) {
        removeFromWishlist(product.id);
        toast.success("Item removed from wishlist");
      } else {
        addToWishlist(product);
        toast.success("Item added to wishlist");
      }
    }, [isWishlisted, removeFromWishlist, addToWishlist, product]);

    const image = (
      <div className="relative aspect-[4/5] overflow-hidden bg-perfume-sandCard">
        <Image
          src={validImageUrl}
          alt={product.name}
          fill
          sizes="(max-width: 639px) 47vw, (max-width: 1023px) 30vw, 23vw"
          className="object-cover transition-transform duration-700 group-hover:scale-[1.035]"
          priority={priority}
        />
        {previewMode && (
          <span className="absolute left-2 top-2 bg-perfume-ivory px-2 py-1 text-[8px] font-bold uppercase tracking-[0.1em] text-perfume-green sm:left-3 sm:top-3 sm:text-[9px]">
            Preview
          </span>
        )}
        {!previewMode && (
          <button
            type="button"
            onClick={handleWishlistToggle}
            className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center bg-perfume-ivory text-perfume-charcoal transition-colors hover:text-perfume-goldDeep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-perfume-gold sm:right-3 sm:top-3"
            aria-label={`${isWishlisted ? "Remove from" : "Add to"} wishlist: ${product.name}`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? "fill-current text-perfume-goldDeep" : ""}`} aria-hidden="true" />
          </button>
        )}
      </div>
    );

    return (
      <article className="group min-w-0">
        {previewMode ? (
          image
        ) : (
          <Link
            href={`/products/${product.slug}`}
            aria-label={`View details for ${product.name}`}
            className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-perfume-gold"
          >
            {image}
          </Link>
        )}

        <div className="pt-3 sm:pt-4">
          <p className="truncate text-[9px] font-bold uppercase tracking-[0.14em] text-perfume-goldDeep sm:text-[10px]">
            {product.concentration || product.category}
            {product.size ? ` · ${product.size}` : ""}
          </p>
          {previewMode ? (
            <h3 className="mt-1.5 line-clamp-2 min-h-[2.4em] font-cormorant text-[19px] leading-[1.15] sm:mt-2 sm:text-[23px]">
              {product.name}
            </h3>
          ) : (
            <Link href={`/products/${product.slug}`} className="block hover:text-perfume-goldDeep focus-visible:outline focus-visible:outline-2 focus-visible:outline-perfume-gold">
              <h3 className="mt-1.5 line-clamp-2 min-h-[2.4em] font-cormorant text-[19px] leading-[1.15] sm:mt-2 sm:text-[23px]">
                {product.name}
              </h3>
            </Link>
          )}
          <p className="mt-1 line-clamp-1 text-[11px] leading-5 text-perfume-charcoal/60 sm:text-xs">
            {product.shortDescription}
          </p>
          <div className="mt-2 flex min-h-8 items-center justify-between gap-2 sm:mt-3">
            <span className="text-sm font-semibold text-perfume-charcoal sm:text-base">{formatPrice(product.price)}</span>
            {previewMode ? (
              <span className="text-right text-[8px] font-bold uppercase tracking-[0.08em] text-perfume-charcoal/55 sm:text-[9px]">
                Not for sale
              </span>
            ) : product.quantity > 0 ? (
              <button
                type="button"
                onClick={handleAddToCart}
                className="inline-flex min-h-10 items-center gap-1.5 border-b border-perfume-gold px-1 text-[9px] font-bold uppercase tracking-[0.08em] text-perfume-green transition-colors hover:text-perfume-goldDeep focus-visible:outline focus-visible:outline-2 focus-visible:outline-perfume-gold sm:gap-2 sm:text-[10px] sm:tracking-[0.1em]"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                Add to Bag
              </button>
            ) : (
              <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-perfume-charcoal/55">Unavailable</span>
            )}
          </div>
        </div>
      </article>
    );
  }
);

ProductCard.displayName = "ProductCard";

export default ProductCard;
