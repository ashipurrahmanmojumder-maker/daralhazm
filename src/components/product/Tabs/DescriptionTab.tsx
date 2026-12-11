"use client";

import { useTranslations } from "@/src/i18n/client";
﻿import type { Product } from "@/src/types";
import { renderableRichText } from "@/src/lib/rich-text";

export default function DescriptionTab({ product }: { product: Product }) {
  const t = useTranslations();
  return <div className="max-w-prose">
    <h2 className="mb-3 font-cormorant text-3xl font-semibold">{t("Description")}</h2>
    <div className="safe-html leading-7" dangerouslySetInnerHTML={{ __html: renderableRichText(product.description || "") }} />
  </div>;
}
