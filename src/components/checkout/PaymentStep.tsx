"use client";

import { useMarketFormat, useTranslations } from "@/src/i18n/client";
import { CreditCard, Banknote } from "lucide-react";
import { UseFormReturn } from "react-hook-form";
import { Button } from "../ui/button";
import { CheckoutStep } from "./CheckoutStep";
import type { CheckoutFormData } from "../../types/checkout";
import { useQuery } from "@apollo/client";
import { GET_PAYMENT_SETTINGS } from "@/src/modules/payment/operation";

interface PaymentStepProps {
  form: UseFormReturn<CheckoutFormData>;
  onBack: () => void;
  onSubmit: () => void;
  isProcessing: boolean;
  total: number;
  clientSecret?: string | null;
  orderId?: string;
  codFee?: number;
}

export function PaymentStep({
  form,
  onBack,
  onSubmit,
  isProcessing,
  total,
  codFee = 10,
}: // clientSecret,
  // orderId,
  PaymentStepProps) {
  const t = useTranslations();
  const { formatPrice } = useMarketFormat();
  const paymentMethods = [
    {
      id: "STRIPE",
      name: "Card via Stripe",
      description: "Continue to Stripe to enter your card details",
      icon: CreditCard,
      fee: 0,
    },
    {
      id: "COD",
      name: "Cash on Delivery",
      description: "Pay when your order arrives",
      icon: Banknote,
      fee: codFee,
    },
  ];

  const { register, watch } = form;
  const paymentMethod = watch("paymentMethod");
  const { data, loading, error, refetch } = useQuery(GET_PAYMENT_SETTINGS);

  if (loading) return <CheckoutStep><p role="status">{t("Loading payment options...")}</p></CheckoutStep>;
  if (error) return <CheckoutStep><p role="alert">{t("Payment options could not load.")}</p><button type="button" className="min-h-11 underline" onClick={() => void refetch()}>{t("Try again")}</button><button type="button" className="ms-4 min-h-11 underline" onClick={onBack}>{t("Back to delivery")}</button></CheckoutStep>;

  const payments = data?.getPaymentSettings;
  // Filter payment methods based on enabled flags
  const availablePaymentMethods = paymentMethods.filter((method) => {
    if (method.id === "STRIPE" && !payments?.stripeEnabled) return false;
    if (method.id === "COD" && !payments?.codEnabled) return false;
    return true;
  });
  return (
    <CheckoutStep>
      <div className="flex items-center mb-6">
        <CreditCard className="w-5 h-5 lg:w-6 lg:h-6 text-primary  mr-3" />
        <h2 className="font-cormorant text-xl lg:text-2xl font-bold text-foreground ">{t("Payment Method")}        </h2>
      </div>

      <div className="space-y-4 lg:space-y-6">
        {/* Payment Method Selection */}
        <div>
          <h3 className="mb-4 text-sm font-semibold">{t("Choose a payment method")}</h3>
          <div className="space-y-3 relative">
            {availablePaymentMethods.length ? (
              availablePaymentMethods.map((method) => (
                <label
                  key={method.id}
                  className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all duration-300 ${paymentMethod === method.id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:bg-accent"
                    }`}
                >
                  <input
                    type="radio"
                    value={method.id}
                    {...register("paymentMethod")}
                    className="mr-3 text-primary focus:ring-ring"
                  />
                  <method.icon className="w-6 h-6 text-foreground mr-3" />
                  <div className="flex-1">
                    <div className="flex items-center">
                      <span className="font-medium text-foreground text-xs sm:text-base">
                        {t(method.name)}
                      </span>
                      {method.fee > 0 && (
                        <span className="ml-2 text-sm text-muted-foreground">
                          +{formatPrice(method.fee)}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {t(method.description)}
                    </div>
                  </div>
                </label>
              ))
            ) : (
              <p className="mt-4 items-center text-center text-sm text-red-600">{t("No payment methods available.")}              </p>
            )}
          </div>
        </div>

        {/* Payment Method Info */}
        {paymentMethod === "COD" && payments?.codEnabled && (
          <div className="p-4 bg-card border border-amber-300 dark:border-amber-800 rounded-xl">
            <div className="flex items-center mb-2">
              <Banknote className="w-5 h-5 text-amber-600 dark:text-amber-400 mr-2" />
              <span className="font-medium text-foreground">{t("Cash on Delivery")}</span>
            </div>
            <p className="text-sm text-muted-foreground">{t("Pay with cash when your order is delivered.")}              {codFee > 0 && ` A service fee of ${formatPrice(codFee)} applies.`}
            </p>
          </div>
        )}


      </div>

      {/* Buttons */}
      <div className="mt-6 flex flex-col sm:flex-row justify-between gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="order-2 sm:order-1"
        >{t("Back to Shipping")}        </Button>

        <Button
          type="button"
          variant="luxury"
          size="lg"
          onClick={onSubmit}
          disabled={isProcessing || !availablePaymentMethods.some((method) => method.id === paymentMethod)}
          className="min-w-[200px] order-1 sm:order-2"
        >
          {paymentMethod === "STRIPE" ? t("Continue to Stripe") : t("Place order")} ({formatPrice(total)})
        </Button>
      </div>
    </CheckoutStep>
  );
}
