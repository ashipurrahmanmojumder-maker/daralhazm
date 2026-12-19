"use client";

import { useMarketFormat, useTranslations } from "@/src/i18n/client";


import Image from "next/image";
import Link from "@/src/i18n/client";
import { Minus, Plus } from "lucide-react";
import type { CartItem as BagItem } from "@/src/types";
import { useWishlistStore } from "@/src/store/wishlistStore";

export default function CartItem({ item, issue, availableQuantity, handleUpdateQuantity, handleRemoveItem }: {
  item: BagItem; issue: string | null; availableQuantity?: number;
  handleUpdateQuantity: (id: string, quantity: number) => void;
  handleRemoveItem: (id: string) => void;
}) {
  const t = useTranslations();
  const { formatPrice } = useMarketFormat();
  const save = useWishlistStore((state) => state.addItem);
  const { product, quantity } = item;
  const photo = product.images?.[product.featuredImage] ?? product.images?.[0];
  const max = availableQuantity ?? product.quantity;
  return <article className="grid grid-cols-[5rem_minmax(0,1fr)] gap-3 p-4 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-5 sm:p-6">
    <div className="relative aspect-[4/5] self-start bg-perfume-sandLight">
      <Image src={photo?.url || "/images/perfume-editorial.svg"} alt="" fill sizes="(max-width: 640px) 80px, 112px" className="object-cover" />
    </div>
    <div className="min-w-0">
      <Link href={`/products/${product.slug}`}><h2 className="font-cormorant text-2xl font-semibold leading-tight">{product.name}</h2></Link>
      {Object.entries(product.selectedVariants ?? {}).map(([name, value]) => <p key={name} className="mt-1 text-sm">{name}: {value}</p>)}
      <p className="mt-2 text-sm font-semibold"><bdi>{formatPrice(product.price * quantity)}</bdi>{quantity > 1 && <small className="ms-2 font-normal"><bdi>{formatPrice(product.price)}</bdi> {t("each")}</small>}</p>
      {issue && <p className="mt-2 text-sm text-red-800" role="status">{issue}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="flex items-center border border-perfume-sand" role="group" aria-label={`Quantity for ${product.name}`}>
          <button type="button" className="grid size-11 place-items-center disabled:opacity-40" aria-label={t("Decrease quantity")} disabled={quantity <= 1 || max < 1} onClick={() => handleUpdateQuantity(product.id, Math.min(quantity - 1, max))}><Minus size={15} aria-hidden="true" /></button>
          <output className="w-8 text-center" aria-live="polite">{quantity}</output>
          <button type="button" className="grid size-11 place-items-center disabled:opacity-40" aria-label={t("Increase quantity")} disabled={quantity >= max || Boolean(issue)} onClick={() => handleUpdateQuantity(product.id, quantity + 1)}><Plus size={15} aria-hidden="true" /></button>
        </div>
        <button type="button" className="min-h-11 text-sm underline" aria-label={`Remove ${product.name}`} onClick={() => handleRemoveItem(product.id)}>{t("Remove")}</button>
        {!product.id.startsWith("preview-") && <button type="button" className="min-h-11 text-sm underline" onClick={() => { save(product); handleRemoveItem(product.id); }}>{t("Save for later")}</button>}
      </div>
    </div>
  </article>;
}
