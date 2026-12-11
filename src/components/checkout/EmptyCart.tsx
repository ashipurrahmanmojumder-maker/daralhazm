"use client";

import { useTranslations } from "@/src/i18n/client";
import Link from "@/src/i18n/client";
import { ShoppingBag } from "lucide-react";

export function EmptyCart() {
  const t = useTranslations();
  return (
    <div className="shopping-experience min-h-[60vh] flex items-center justify-center">
      <div className="text-center max-w-md mx-auto px-4">
        <div className="w-24 h-24 bg-cream-200 rounded-full flex items-center justify-center mx-auto mb-6">
          <ShoppingBag className="w-12 h-12 text-muted-foreground" />
        </div>
        <h1 className="font-cormorant text-2xl lg:text-3xl font-bold text-foreground  mb-4">{t("Your cart is empty")}        </h1>
        <p className="text-muted-foreground mb-8">{t("Add a fragrance to your shopping bag to continue.")}        </p>
        <Link href="/products" className="shopping-action">{t("Explore fragrances")}</Link>
      </div>
    </div>
  );
}
