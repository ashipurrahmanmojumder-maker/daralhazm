"use client";

import { useMarketFormat, useTranslations } from "@/src/i18n/client";
import { Truck } from "lucide-react";
import { UseFormReturn } from "react-hook-form";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { CheckoutStep } from "./CheckoutStep";
import { CouponInput } from "./CouponInput";
import type { CheckoutFormData } from "../../types/checkout";

interface ShippingInformationStepProps {
  form: UseFormReturn<CheckoutFormData>;
  onNext: () => void;
  onBack: () => void;
  subtotal: number;
  isGiftCardEnabled?: boolean;
  expressEnabled?: boolean;
  scheduledEnabled?: boolean;
  giftCardFeeAmount?: number;
  deliveryFlatRate?: number;
  expressDeliveryFee?: number;
  scheduledDeliveryFee?: number;
  freeShippingThreshold?: number | null;
}

const emirates = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
];

export function ShippingInformationStep({
  form,
  onNext,
  onBack,
  subtotal,
  isGiftCardEnabled = false,
  expressEnabled = false,
  scheduledEnabled = false,
  giftCardFeeAmount = 0,
  deliveryFlatRate = 15,
  expressDeliveryFee = 30,
  scheduledDeliveryFee = 10,
  freeShippingThreshold = null,
}: ShippingInformationStepProps) {
  const t = useTranslations();
  const { formatPrice } = useMarketFormat();
  const {
    register,
    formState: { errors },
    watch,
  } = form;
  const deliveryType = watch("deliveryType");
  const selectedEmirate = watch("emirate");

  return (
    <CheckoutStep>
      <div className="flex items-center mb-6">
        <Truck className="w-5 h-5 lg:w-6 lg:h-6 text-primary  mr-3" />
        <h2 className="font-cormorant text-xl lg:text-2xl font-bold text-foreground ">{t("Shipping Information")}        </h2>
      </div>

      <div className="space-y-4 lg:space-y-6">
        <Input
          className="bg-transparent placeholder-foreground"
          autoComplete="street-address"
          placeholder={t("Building, street and district")}
          label={t("Street Address")}
          {...register("address")}
          error={errors.address?.message}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
          <Input
            className="bg-transparent placeholder-foreground"
            autoComplete="address-level2"
            label={t("City")}
            {...register("city")}
            error={errors.city?.message}
          />
          <div>
            <label htmlFor="shipping-emirate" className="block text-sm font-medium text-foreground mb-2">{t("Emirate")}            </label>

            <select
              id="shipping-emirate"
              autoComplete="address-level1"
              aria-invalid={Boolean(errors.emirate)}
              aria-describedby={errors.emirate ? "emirate-error" : undefined}
              {...register("emirate")}
              className="w-full px-4 py-3 border border-border  bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-300"
            >
              <option value="">{t("Select an emirate")}</option>
              {selectedEmirate && !emirates.includes(selectedEmirate) && <option value={selectedEmirate}>{selectedEmirate}</option>}
              {emirates.map(emirate => <option key={emirate} value={emirate}>{t(emirate)}</option>)}
            </select>

            {errors.emirate && (
              <p id="emirate-error" className="mt-1 text-sm text-red-600">
                {t(errors.emirate.message ?? "")}
              </p>
            )}
          </div>

          <Input
            className="bg-transparent placeholder-foreground"
            autoComplete="postal-code"
            label={t("Postal Code (Optional)")}
            {...register("postalCode")}
          />
        </div>

        <fieldset>
          <legend className="block text-sm font-medium text-foreground  mb-4">{t("Delivery options")}          </legend>
          <div className="space-y-3">
            <label className="flex items-center group p-4 border-2 border-border  rounded-xl cursor-pointer hover:bg-perfume-sandLight transition-all duration-300">
              <input
                type="radio"
                value="STANDARD"
                {...register("deliveryType")}
                className="mr-3 text-primary  focus:ring-ring"
              />
              <div className="flex-1">
                <div className="font-medium text-foreground group-hover:text-foreground">{t("Standard Delivery")}                </div>
                <div className="text-sm text-muted-foreground group-hover:text-foreground">

                  {freeShippingThreshold !== null && subtotal >= freeShippingThreshold ? t("Free") : formatPrice(deliveryFlatRate)}
                </div>
              </div>
            </label>

            {expressEnabled && <label className="flex items-center group p-4 border-2 border-border  rounded-xl cursor-pointer hover:bg-perfume-sandLight transition-all duration-300">
              <input
                type="radio"
                value="EXPRESS"
                {...register("deliveryType")}
                className="mr-3 text-primary  focus:ring-ring"
              />
              <div className="flex-1">
                <div className="font-medium text-foreground  flex items-center group-hover:text-foreground">{t("Express delivery")}                </div>
                <div className="text-sm text-muted-foreground group-hover:text-foreground">
                  <bdi>{formatPrice(expressDeliveryFee)}</bdi>
                </div>
              </div>
            </label>}

            {scheduledEnabled && <label className="flex group items-center p-4 border-2 border-border  rounded-xl cursor-pointer hover:bg-perfume-sandLight transition-all duration-300">
              <input
                type="radio"
                value="SCHEDULED"
                {...register("deliveryType")}
                className="mr-3 text-primary  focus:ring-ring"
              />
              <div className="flex-1">
                <div className="font-medium text-foreground group-hover:text-foreground">{t("Scheduled Delivery")}                </div>
                <div className="text-sm text-muted-foreground group-hover:text-foreground">
                  <bdi>{formatPrice(scheduledDeliveryFee)}</bdi>
                </div>
              </div>
            </label>}
          </div>
        </fieldset>

        {deliveryType === "SCHEDULED" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 p-4 bg-background rounded-xl">
            <Input
              label={t("Preferred date")}
              error={errors.deliveryDate?.message}
              className="bg-background"
              type="date"
              {...register("deliveryDate")}
            />
            <div>
              <label className="block text-sm font-medium text-foreground  mb-2">{t("Preferred Time")}              </label>
              <select
                {...register("deliveryTime")}
                className="w-full px-4 py-3 border border-border bg-background text-foreground  rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
              >
                <option value="">{t("Select Time")}</option>
                <option value="morning">{t("Morning (9AM - 12PM)")}</option>
                <option value="afternoon">{t("Afternoon (12PM - 5PM)")}</option>
                <option value="evening">{t("Evening (5PM - 8PM)")}</option>
              </select>
            </div>
          </div>
        )}


        {isGiftCardEnabled && (
          <div className="p-4 border-2 border-primary/20 bg-primary/5 rounded-xl">
            <h3 className="font-medium text-foreground flex items-center mb-3">
              <span className="mr-2">🎁</span> {t("Gift Options")}            </h3>
            <label className="flex items-center cursor-pointer group">
              <div className="relative flex items-center">
                <input
                  type="checkbox"
                  {...register("hasGiftCard")}
                  className="w-5 h-5 rounded border-2 border-border text-primary focus:ring-primary transition-all duration-300"
                />
              </div>
              <div className="ml-3">
                <span className="text-sm font-medium text-foreground">{t("Include Gift Card and Special Packaging")}                </span>
                <p className="text-xs text-muted-foreground group-hover:text-primary transition-colors">
                  {t("Gift Card")} <bdi>{formatPrice(giftCardFeeAmount)}</bdi>
                </p>
              </div>
            </label>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-foreground  mb-2">{t("Special Instructions (Optional)")}          </label>
          <textarea
            {...register("specialInstructions")}
            rows={3}
            className="w-full px-4 py-3 border bg-transparent text-foreground border-border  rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-300"
            placeholder={t("Special delivery instructions, gift message, or occasion details...")}
          />
        </div>

        {/* Coupon Input */}
        <CouponInput />
      </div>

      <div className="mt-6 flex sm:flex-row flex-col gap-4 sm:gap-0 justify-between">
        <Button type="button" variant="outline" onClick={onBack}>{t("Back to Information")}        </Button>
        <Button type="button" variant="luxury" onClick={async () => {
          if ((deliveryType === "EXPRESS" && !expressEnabled) || (deliveryType === "SCHEDULED" && !scheduledEnabled)) return;
          const fields: (keyof CheckoutFormData)[] = ["address", "city", "emirate", "deliveryType"];
          if (deliveryType === "SCHEDULED") fields.push("deliveryDate", "deliveryTime");
          if (await form.trigger(fields, { shouldFocus: true })) onNext();
        }}>{t("Continue to Payment")}        </Button>
      </div>
    </CheckoutStep >
  );
}
