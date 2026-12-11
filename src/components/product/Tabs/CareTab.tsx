"use client";

import { useTranslations } from "@/src/i18n/client";
﻿import type { Product } from "@/src/types";

export default function CareTab({ product }: { product: Product }) {
  const t = useTranslations();
  return <div className="max-w-prose">
    <h2 className="mb-3 font-cormorant text-3xl font-semibold">{t("Care instructions")}</h2>
    <p className="whitespace-pre-line leading-7">{product.careInstructions || "Care instructions are not listed for this fragrance."}</p>
  </div>;
}
