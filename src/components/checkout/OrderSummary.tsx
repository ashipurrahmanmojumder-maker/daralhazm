"use client";

import { useMarketFormat, useTranslations } from "@/src/i18n/client";
import Image from "next/image";
import { motion } from "framer-motion";
import type { CartItem } from "../../types";

interface OrderSummaryProps {
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  codFee: number;
  tax: number;
  total: number;
  couponDiscount?: number;
  vatRate?: number;
}

export function OrderSummary({
  items,
  subtotal,
  deliveryFee,
  codFee,
  tax,
  total,
  couponDiscount = 0,
  giftCardFee = 0,
  hasGiftCard = false,
  onGiftCardChange,
  isGiftCardEnabled = false,
  giftCardFeeAmount = 0,
  vatRate = 5,
  onCustomizeGiftCard,
}: OrderSummaryProps & {
  giftCardFee?: number;
  hasGiftCard?: boolean;
  onGiftCardChange?: (checked: boolean) => void;
  isGiftCardEnabled?: boolean;
  giftCardFeeAmount?: number;
  onCustomizeGiftCard?: () => void;
}) {
  const t = useTranslations();
  const { formatPrice } = useMarketFormat();
  return (
    <motion.div
      className="shopping-panel p-5 sm:p-6 xl:sticky xl:top-32"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, delay: 0.3 }}
    >
      <h2 className="font-cormorant text-xl font-bold text-foreground  mb-6">{t("Order Summary")}      </h2>

      {/* Items */}
      <div className="space-y-4 mb-6 max-h-64 overflow-y-auto">
        {items.map((item) => (
          <div key={item.product.id} className="flex items-center space-x-3">
            <div className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
              <Image
                src={item.product.images?.[0]?.url || "/placeholder.svg"}
                alt=""
                sizes="64px"
                fill
                className="object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-foreground  sm:text-sm text-xs line-clamp-2">
                {item.product.name}
              </h4>
              <p className="text-muted-foreground text-sm">{t("Qty:")} {item.quantity}
              </p>
            </div>
            <div className="text-right">
              <p className="font-medium text-foreground ">
                {formatPrice(item.product.price * item.quantity)}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="space-y-3 border-t border-border  pt-4">
        <div className="flex justify-between">
          <span className="text-muted-foreground">{t("Subtotal")}</span>
          <span className="font-medium">{formatPrice(subtotal)}</span>
        </div>

        {couponDiscount > 0 && (
          <div className="flex justify-between text-green-600">
            <span>{t("Discount")}</span>
            <span>-{formatPrice(couponDiscount)}</span>
          </div>
        )}

        <div className="flex justify-between">
          <span className="text-muted-foreground">{t("Delivery")}</span>
          <span className="font-medium">
            {deliveryFee === 0 ? t("Free") : formatPrice(deliveryFee)}
          </span>
        </div>

        {codFee > 0 && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("COD Fee")}</span>
            <span className="font-medium">{formatPrice(codFee)}</span>
          </div>
        )}

        {/* Gift Card Option */}
        {isGiftCardEnabled && onGiftCardChange && (
          <div className="py-2">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasGiftCard}
                onChange={(e) => onGiftCardChange(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground">Include Gift Card (+{formatPrice(giftCardFeeAmount)})</span>
            </label>
            {hasGiftCard && onCustomizeGiftCard && (
              <button
                type="button"
                onClick={onCustomizeGiftCard}
                className="text-xs text-primary font-medium underline hover:text-primary/80 transition-colors ml-6 mt-1 block"
              >{t("Customize Card")}              </button>
            )}
          </div>
        )}

        {giftCardFee > 0 && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("Gift Card")}</span>
            <span className="font-medium">{formatPrice(giftCardFee)}</span>
          </div>
        )}

        <div className="flex justify-between">
          <span className="text-muted-foreground">{t("VAT (")}{vatRate}%)</span>
          <span className="font-medium">{formatPrice(tax)}</span>
        </div>

        <div className="border-t border-border  pt-3">
          <div className="flex justify-between">
            <span className="text-lg font-semibold text-foreground ">{t("Total")}            </span>
            <span className="text-lg font-bold text-foreground ">
              {formatPrice(total)}
            </span>
          </div>
        </div>
      </div>

    </motion.div>
  );
}
