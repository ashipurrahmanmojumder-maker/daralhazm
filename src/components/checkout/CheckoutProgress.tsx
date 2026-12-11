"use client";

import { useTranslations } from "@/src/i18n/client";
﻿export function CheckoutProgress({ currentStep }: { currentStep: number }) {
  const t = useTranslations();
  return <ol className="mb-6 grid grid-cols-3 gap-2 border-y border-perfume-sand py-3 text-xs sm:text-sm" aria-label={t("Checkout progress")}>
    {["Contact", "Delivery", "Payment"].map((name, index) => <li key={name} aria-current={currentStep === index + 1 ? "step" : undefined}
      className={currentStep === index + 1 ? "font-bold text-perfume-green" : "text-perfume-charcoal/80"}>
      <span aria-hidden="true" className="me-1.5">{index + 1}.</span>{t(name)}
    </li>)}
  </ol>;
}
