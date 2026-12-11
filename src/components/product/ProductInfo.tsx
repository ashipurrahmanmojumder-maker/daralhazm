"use client";

import { catalogMeasurement } from "@/src/i18n/locale";
import { useLocale, useMarketFormat, useTranslations } from "@/src/i18n/client";
import { Heart, Minus, Plus, Share2 } from "lucide-react";
import { toast } from "sonner";
import { renderableRichText } from "@/src/lib/rich-text";
import { fragrancePyramid, type CatalogProduct } from "@/src/lib/product-experience";

type Props = {
  product: CatalogProduct;
  preview: boolean;
  quantity: number;
  setQuantity: (quantity: number) => void;
  setVariant: (variants: Record<string, string>) => void;
  selectedVariants: Record<string, string>;
  isWishlisted: boolean;
  handleAddToCart: (selectedVariants: Record<string, string>) => void;
  handleWishlistToggle: () => void;
};
const square = "inline-flex size-11 shrink-0 items-center justify-center border border-perfume-sand text-perfume-green hover:bg-perfume-sandLight focus-visible:outline focus-visible:outline-2 focus-visible:outline-perfume-green disabled:opacity-50";

export default function ProductInfo({ product, preview, quantity, setQuantity, setVariant, selectedVariants, isWishlisted, handleAddToCart, handleWishlistToggle }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const { formatPrice } = useMarketFormat();
  const notes = fragrancePyramid(product.tags ?? []);
  const options = (product.variantOptions ?? []).filter((option) => option.values.length > 0);
  const selection = Object.fromEntries(options.map((option) => [option.name, selectedVariants[option.name] ?? option.values[0]]));
  const inStock = product.quantity > 0;
  const compare = (product.compareAtPrice ?? 0) > product.price ? product.compareAtPrice : undefined;
  const concentration = product.concentration || product.category;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: product.name, url: window.location.href });
      else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success(t("Product link copied"));
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) toast.error(t("Couldn’t share this product"));
    }
  }
  return <div className="min-w-0 text-perfume-charcoal">
    <p className="text-sm font-semibold text-perfume-green"><bdi>{t(concentration)}</bdi>{product.size && <> · <bdi>{catalogMeasurement(product.size, locale)}</bdi></>}</p>
    <h1 className="mt-2 font-cormorant text-5xl font-semibold leading-[.94] sm:text-6xl"><bdi translate="no">{product.name}</bdi></h1>
    <div className="mt-5 flex flex-wrap items-baseline gap-3">
      <span className="text-2xl font-semibold"><bdi>{formatPrice(product.price)}</bdi></span>
      {compare !== undefined && <del className="text-sm text-perfume-charcoal/75"><bdi>{formatPrice(compare)}</bdi></del>}
    </div>
    {product.shortDescription && <div className="mt-5 max-w-prose leading-7 text-perfume-charcoal/85" dir="auto" dangerouslySetInnerHTML={{ __html: renderableRichText(product.shortDescription) }} />}
    {notes.length > 0 && <section className="mt-6 border-y border-perfume-sand py-4" aria-label={t("Fragrance notes")}>
      <h2 className="mb-3 font-cormorant text-3xl font-semibold">{t("Fragrance notes")}</h2>
      <dl className="grid gap-3 sm:grid-cols-3">{notes.map(({ name, notes: values }) => <div key={name}><dt className="text-sm font-semibold">{t(name)}</dt><dd className="mt-1 text-sm"><bdi>{values.join(", ")}</bdi></dd></div>)}</dl>
    </section>}
    {preview ? <p className="mt-6 border border-perfume-sand bg-perfume-sandLight px-4 py-3 text-sm font-semibold">{t("Fictional preview product · Not for sale")}</p> : <>
      <p className="mt-6 border-t border-perfume-sand pt-5 text-sm font-semibold" role="status">{inStock ? t("In stock") : t("Out of stock")}</p>
      {options.map((option) => <fieldset className="mt-4" key={option.id}>
        <legend className="mb-2 text-sm font-semibold">{option.name}</legend>
        <div className="flex flex-wrap gap-2">{option.values.map((v) => <button type="button" key={v} aria-pressed={selection[option.name] === v}
          onClick={() => setVariant({ ...selection, [option.name]: v })}
          className={`min-h-11 border px-3 text-sm focus-visible:outline focus-visible:outline-2 ${selection[option.name] === v ? "border-perfume-green bg-perfume-green text-perfume-ivory" : "border-perfume-sand text-perfume-green"}`}>{v}</button>)}</div>
      </fieldset>)}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label={t("Quantity")} className="flex items-center">
          <button type="button" className={square} aria-label={t("Decrease quantity")} disabled={!inStock || quantity <= 1} onClick={() => setQuantity(quantity - 1)}><Minus size={16} aria-hidden="true" /></button>
          <output className="min-w-10 text-center" aria-live="polite">{quantity}</output>
          <button type="button" className={square} aria-label={t("Increase quantity")} disabled={quantity >= product.quantity} onClick={() => setQuantity(quantity + 1)}><Plus size={16} aria-hidden="true" /></button>
        </div>
        <p className="text-sm">{t("Subtotal")} <strong><bdi>{formatPrice(product.price * quantity)}</bdi></strong></p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={!inStock || quantity > product.quantity} onClick={() => handleAddToCart(selection)} className="min-h-11 flex-1 bg-perfume-green px-3 text-sm font-semibold text-perfume-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-perfume-green disabled:opacity-50">{t("Add to bag")}</button>
        <button type="button" className={square} aria-label={t("Wishlist")} aria-pressed={isWishlisted} onClick={handleWishlistToggle}><Heart size={18} fill={isWishlisted ? "currentColor" : "none"} aria-hidden="true" /></button>
        <button type="button" className={square} aria-label={t("Share product")} onClick={() => void share()}><Share2 size={17} aria-hidden="true" /></button>
      </div>
    </>}
  </div>;
}
