"use client";

import { useTranslations } from "@/src/i18n/client";
﻿import Link from "@/src/i18n/client";

export default function DeliveryTab() {
  const t = useTranslations();
  return <div className="max-w-prose">
    <h2 className="mb-3 font-cormorant text-3xl font-semibold">{t("Delivery")}</h2>
    <p>{t("Available options and charges are shown at checkout.")}</p>
    <Link href="/delivery" className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4">{t("Delivery information")}</Link>
  </div>;
}
