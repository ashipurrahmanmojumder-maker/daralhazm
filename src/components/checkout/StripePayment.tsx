"use client";

import { useTranslations } from "@/src/i18n/client";
import React, { useState } from "react";
import { loadStripe } from "@stripe/stripe-js/pure";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { Button } from "../ui/button";
import { Loader2, CreditCard, Shield } from "lucide-react";

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey && /^pk_test_[a-zA-Z0-9]{16,}$/.test(stripeKey) &&
  !/placeholder|example|changeme/i.test(stripeKey) ? loadStripe(stripeKey) : null;

interface StripePaymentProps {
  clientSecret: string;
  amountLabel: string;
  orderId: string;
  onSuccess: () => void;
  onError: (error: string) => void;
}

export function StripePayment({
  clientSecret,
  amountLabel,
  orderId,
  onSuccess,
  onError,
}: StripePaymentProps) {
  const t = useTranslations();
  if (!stripePromise) return <p role="status">{t("Card payment is unavailable.")}</p>;
  const options = {
    clientSecret,
    appearance: {
      theme: "stripe" as const,
      variables: {
        color: "#d4af37",
        colorBackground: "#fdf5e6",
        colorText: "#2c2c2c",
        borderRadius: "8px",
      },
    },
  };
  return (
    <Elements stripe={stripePromise} options={options}>
      <PaymentForm
        amountLabel={amountLabel}
        orderId={orderId}
        onSuccess={onSuccess}
        onError={onError}
      />
    </Elements>
  );
}

function PaymentForm({
  amountLabel,
  orderId,
  onSuccess,
  onError,
}: Omit<StripePaymentProps, "clientSecret">) {
  const t = useTranslations();
  const stripe = useStripe();
  const elements = useElements();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!stripe || !elements) {
      onError("Payment system not ready");
      return;
    }

    setIsLoading(true);

    try {
      // Submit the form
      const { error: submitError } = await elements.submit();
      if (submitError) {
        onError(submitError.message || "Form validation failed");
        return;
      }

      // Confirm the payment
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${process.env.NEXT_PUBLIC_URL}/checkout/success?orderId=${orderId}`,
        },
      });

      if (error) {
        onError(error.message || "Payment failed");
      } else {
        onSuccess();
      }
    } catch (err: any) {
      onError(err.message || "Payment failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-2">
        <CreditCard className="w-5 h-5 text-primary " />
        <h3 className="text-lg font-semibold text-foreground ">{t("Complete Your Payment")}        </h3>
      </div>

      {/* Payment Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="p-4 bg-cream-50 border border-border  rounded-xl">
          <PaymentElement />
        </div>

        {/* Security Notice */}
        <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
          <div className="flex items-center mb-2">
            <Shield className="w-5 h-5 text-green-600 mr-2" />
            <span className="font-medium text-green-800">{t("Secure Payment")}</span>
          </div>
          <p className="text-green-700 text-sm">
            Your payment information is encrypted and secure. We never store
            your card details.
          </p>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={!stripe || isLoading}
          variant="luxury"
          size="lg"
          className="w-full"
        >
          {isLoading ? (
            <div className="flex items-center">
              <Loader2 className="w-5 h-5 animate-spin mr-2" />{t("Processing Payment...")}            </div>
          ) : (
            `Complete Payment • ${amountLabel}`
          )}
        </Button>
      </form>
    </div>
  );
}
