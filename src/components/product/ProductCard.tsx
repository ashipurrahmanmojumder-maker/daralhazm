"use client";

import { trackItems } from "@/src/lib/analytics/browser";
import { memo, useCallback } from "react";
import Image from "next/image";
import Link from "@/src/i18n/client";
import { Heart, ShoppingBag } from "lucide-react";
import type { Product } from "../../types";
import { useLocale, useMarketFormat, useTranslations } from "@/src/i18n/client";
import { catalogMeasurement } from "@/src/i18n/locale";
import { productImageAlt } from "@/src/lib/product-media";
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
    const locale = useLocale();
    const t = useTranslations();
    const { formatPrice } = useMarketFormat();
    const addItem = useCartStore((state) => state.addItem);
    const {
      addItem: addToWishlist,
      removeItem: removeFromWishlist,
      isInWishlist,
    } = useWishlistStore();

    const isWishlisted = isInWishlist(product.id);
    const featuredImage = product.images?.[product.featuredImage || 0] ?? product.images?.[0];
    const imageUrl = featuredImage?.url || "/images/perfume-editorial.svg";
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

    const selectItem = () => { if (!previewMode) trackItems("select_item", [{ product, quantity: 1 }]); };
    const image = (
      <div className="relative aspect-[4/5] overflow-hidden bg-perfume-sandCard">
        <Image
          src={validImageUrl}
          alt={productImageAlt(featuredImage ?? {}, locale, product.name)}
          fill
          sizes="(max-width: 639px) 47vw, (max-width: 1023px) 30vw, 23vw"
          className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.035] motion-reduce:transition-none"
          priority={priority}
        />
        {previewMode && (
          <span className="absolute start-2 top-2 bg-perfume-ivory px-2 py-1 text-[8px] font-bold uppercase tracking-[0.1em] text-perfume-green sm:start-3 sm:top-3 sm:text-[9px]">
            {t("Preview")}
          </span>
        )}

      </div>
    );

    return (
      <article className="group min-w-0">
        <div className="relative">
          <Link
              href={`/products/${product.slug}`}
              onClick={selectItem}
              aria-label={`View details for ${product.name}`}
              className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-perfume-gold"
            >
            {image}
          </Link>
          {!previewMode && (
            <button
              type="button"
              onClick={handleWishlistToggle}
              className="absolute end-2 top-2 flex h-11 w-11 items-center justify-center bg-perfume-ivory text-perfume-charcoal transition-colors hover:text-perfume-goldDeep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-perfume-gold sm:end-3 sm:top-3"
              aria-pressed={isWishlisted}
              aria-label={`${isWishlisted ? "Remove from" : "Add to"} wishlist: ${product.name}`}
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? "fill-current text-perfume-goldDeep" : ""}`} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="pt-3 sm:pt-4">
          <p className="truncate text-[9px] font-bold uppercase tracking-[0.14em] text-perfume-goldDeep sm:text-[10px]">
            <bdi>{t(product.concentration || product.category)}</bdi>
            {product.size && <> · <bdi>{catalogMeasurement(product.size, locale)}</bdi></>}
          </p>
          <Link href={`/products/${product.slug}`} onClick={selectItem} className="block hover:text-perfume-goldDeep focus-visible:outline focus-visible:outline-2 focus-visible:outline-perfume-gold">
              <h3 className="mt-1.5 line-clamp-2 min-h-[2.4em] font-cormorant text-[19px] leading-[1.15] sm:mt-2 sm:text-[23px]">
                <bdi translate="no">{product.name}</bdi>
              </h3>
          </Link>
          <p className="mt-1 line-clamp-2 min-h-10 text-[11px] leading-5 text-perfume-charcoal/60 sm:text-xs">
            <bdi>{product.shortDescription}</bdi>
          </p>
          <div className="mt-2 flex min-h-8 items-center justify-between gap-2 sm:mt-3">
            <span className="text-sm font-semibold text-perfume-charcoal sm:text-base"><bdi>{formatPrice(product.price)}</bdi></span>
            {previewMode ? (
              <span className="text-right text-[8px] font-bold uppercase tracking-[0.08em] text-perfume-charcoal/55 sm:text-[9px]">
                {t("Not for sale")}
              </span>
            ) : product.quantity > 0 && product.hasVariants ? (
              <Link href={`/products/${product.slug}`} className="inline-flex min-h-11 items-center border-b border-perfume-gold px-1 text-xs font-semibold text-perfume-green">{t("Choose options")}</Link>
            ) : product.quantity > 0 ? (
              <button
                type="button"
                onClick={handleAddToCart}
                className="inline-flex min-h-11 items-center gap-1.5 border-b border-perfume-gold px-1 text-[9px] font-bold uppercase tracking-[0.08em] text-perfume-green transition-colors hover:text-perfume-goldDeep focus-visible:outline focus-visible:outline-2 focus-visible:outline-perfume-gold sm:gap-2 sm:text-[10px] sm:tracking-[0.1em]"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                {t("Add to Bag")}
              </button>
            ) : (
              <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-perfume-charcoal/55">{t("Out of stock")}</span>
            )}
          </div>
        </div>
      </article>
    );
  }
);

ProductCard.displayName = "ProductCard";

export default ProductCard;
