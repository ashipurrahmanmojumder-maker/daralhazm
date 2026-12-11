"use client";

import { useLocale, useTranslations } from "@/src/i18n/client";


import { useEffect, useRef } from "react";
import Image from "next/image";
import type { Product } from "@/src/types";
import { productImageAlt } from "@/src/lib/product-media";

export default function ImageModal({ product, selectedImage, isImageModalOpen, setIsImageModalOpen }: {
  product: Product; selectedImage: number; isImageModalOpen: boolean; setIsImageModalOpen: (open: boolean) => void;
}) {
  const t = useTranslations();
  const ref = useRef<HTMLDialogElement>(null);
  const locale = useLocale();
  const image = product.images[selectedImage];
  useEffect(() => {
    const dialog = ref.current;
    if (isImageModalOpen && dialog && !dialog.open) dialog.showModal();
    if (!isImageModalOpen && dialog?.open) dialog.close();
  }, [isImageModalOpen]);

  return <dialog ref={ref} aria-label={t("Enlarged product image")} onClose={() => setIsImageModalOpen(false)} className="w-[min(92vw,52rem)] max-w-none border border-perfume-sand bg-perfume-ivory p-2 text-perfume-green backdrop:bg-perfume-charcoal/85">
    <div className="flex justify-end"><button type="button" autoFocus onClick={() => ref.current?.close()} className="min-h-11 px-3 text-sm font-semibold underline">{t("Close image")}</button></div>
    {isImageModalOpen && image && <div className="relative h-[min(70vh,42rem)]">
      <Image src={image.url} alt={productImageAlt(image, locale, product.name)} fill sizes="(max-width: 832px) 92vw, 832px" className="object-contain" />
    </div>}
  </dialog>;
}
