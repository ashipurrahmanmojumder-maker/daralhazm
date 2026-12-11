"use client";
import { useLocale } from "@/src/i18n/client";

import { useTranslations } from "@/src/i18n/client";
﻿import Image from "next/image";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import type { Product } from "@/src/types";
import { productImageAlt } from "@/src/lib/product-media";

type Props = {
  product: Product;
  selectedImage: number;
  setSelectedImage: (index: number) => void;
  nextImage: () => void;
  prevImage: () => void;
  setIsImageModalOpen: (isOpen: boolean) => void;
};
const button = "flex size-11 items-center justify-center bg-perfume-ivory text-perfume-green shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-perfume-green";

export default function ProductImages({ product, selectedImage, setSelectedImage, nextImage, prevImage, setIsImageModalOpen }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const image = product.images[selectedImage];
  return <section aria-label={t("Product image gallery")} className="min-w-0">
    <div className="relative aspect-[5/6] bg-perfume-sandLight sm:aspect-[1/1]">
      <Image src={image?.url || "/images/perfume-editorial.svg"} alt={productImageAlt(image ?? {}, locale, product.name)} fill priority sizes="(max-width: 767px) 92vw, (max-width: 1400px) 48vw, 650px" className="object-contain" />
      {image && <button type="button" onClick={() => setIsImageModalOpen(true)} className={`absolute end-3 top-3 ${button}`} aria-label={t("Enlarge product image")}><Maximize2 size={17} aria-hidden="true" /></button>}
      {product.images.length > 1 && <>
        <button type="button" onClick={prevImage} className={`absolute start-3 top-1/2 -translate-y-1/2 ${button}`} aria-label={t("Previous image")}><ChevronLeft aria-hidden="true" className="rtl:rotate-180" /></button>
        <button type="button" onClick={nextImage} className={`absolute end-3 top-1/2 -translate-y-1/2 ${button}`} aria-label={t("Next image")}><ChevronRight aria-hidden="true" className="rtl:rotate-180" /></button>
      </>}
    </div>
    {product.images.length > 1 && <>
      <p className="sr-only" role="status">{t("Image")} {selectedImage + 1} {t("of")} {product.images.length}</p>
      <div className="mt-3 flex gap-2 overflow-auto p-1">
        {product.images.map((thumb, index) => <button key={index} type="button" onClick={() => setSelectedImage(index)} aria-label={`${t("Show image")} ${index + 1}`} aria-pressed={index === selectedImage}
          className={`relative size-16 shrink-0 bg-perfume-sandLight focus-visible:outline focus-visible:outline-2 focus-visible:outline-perfume-green ${index === selectedImage ? "ring-2 ring-perfume-green" : "border border-perfume-sand"}`}>
          <Image src={thumb.url} alt="" fill sizes="64px" className="object-cover" />
        </button>)}
      </div>
    </>}
  </section>;
}
