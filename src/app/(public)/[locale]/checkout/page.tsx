"use client";

import AnalyticsView from "@/src/components/layout/AnalyticsView";
import Link, { useTranslations } from "@/src/i18n/client";
import { useMemo, Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { useCheckout } from "@/src/hooks/useCheckout";
import { useCartStore } from "@/src/store/cartStore";
import { useAuth } from "@/src/hooks/useAuth";
import {
  CheckoutHeader,
  CheckoutProgress,
  EmptyCart,
} from "@/src/components/checkout";
import { GiftCardCreator } from "@/src/components/checkout/GiftCardCreator";

// Lazy-load heavy components only
const ShippingInformationStep = dynamic(() =>
  import("@/src/components/checkout/ShippingInformationStep").then(
    (mod) => mod.ShippingInformationStep
  )
);
const PersonalInformationStep = dynamic(() =>
  import("@/src/components/checkout/PersonalInformationStep").then(
    (mod) => mod.PersonalInformationStep
  )
);
const PaymentStep = dynamic(
  () =>
    import("@/src/components/checkout/PaymentStep").then(
      (mod) => mod.PaymentStep
    ),
  { ssr: false } // Stripe needs client-side only
);
const OrderSummary = dynamic(
  () =>
    import("@/src/components/checkout/OrderSummary").then(
      (mod) => mod.OrderSummary
    ),
  { ssr: false }
);

// Skeleton loader
function SkeletonBox({ className }: { className: string }) {
  return <div className={`bg-perfume-sandLight motion-safe:animate-pulse ${className}`} />;
}

export default function CheckoutPage() {
  const t = useTranslations();
  const [isGiftCardModalOpen, setGiftCardModalOpen] = useState(false);
  const { items } = useCartStore();
  const { data: user, isFetching, isError, refetch } = useAuth({ refetchOnMount: "always" });
  const userId = user?.id;

  const {
    form,
    currentStep,
    isProcessing,
    submitError,
    orderId,
    clientSecret,
    calculateTotals,
    handleSubmit,
    nextStep,
    prevStep,
    settings,
    settingsLoading,
    settingsError,
    refetchSettings,
  } = useCheckout(userId || "");

  const calculations = useMemo(() => calculateTotals(), [calculateTotals]);

  if (isProcessing) {
    return (
      <div className="shopping-experience min-h-[60vh] flex items-center justify-center">
        <div className="text-center" role="status" aria-live="polite">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-luxury-500 mx-auto mb-4"></div>
          <h2 className="text-xl font-cormorant font-bold text-foreground  mb-2">{t("Processing Your Order")}          </h2>
          <p className="text-foreground ">{t("Please wait while we process your order...")}          </p>
        </div>
      </div>
    );
  }

  if (items.length === 0) return <EmptyCart />;

  // The session endpoint returns null for a confirmed guest. A failed or
  // pending request must never be interpreted as consent to guest checkout.
  if (isError || isFetching || user === undefined) {
    return (
      <div className="shopping-experience min-h-[60vh] py-12 text-center">
        {isError ? (
          <div role="alert">
            <p>{t("We could not verify your session.")}</p>
            <button type="button" className="min-h-11 underline" onClick={() => void refetch()}>
              {t("Try again")}
            </button>
          </div>
        ) : <p role="status">{t("Checking your session…")}</p>}
      </div>
    );
  }

  if (!settings) return <div className="shopping-experience min-h-[65vh] px-5 py-10 sm:px-10">
    <div className="mx-auto max-w-3xl"><CheckoutHeader />
      <div className="shopping-panel p-6">
        <p role={settingsError ? "alert" : "status"}>{settingsLoading ? t("Loading delivery and tax settings…") : t("Checkout settings are unavailable. Please try again.")}</p>
        {!settingsLoading && <button type="button" className="mt-3 min-h-11 underline" onClick={() => void refetchSettings()}>{t("Try again")}</button>}
      </div>
    </div>
  </div>;

  return (
    <div className="shopping-experience min-h-[70vh]">
      <AnalyticsView event="begin_checkout" lines={items} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Header & Progress */}
        <CheckoutHeader />
        <CheckoutProgress currentStep={currentStep} />
        {submitError && <p role="alert" className="mb-5 border border-red-700 bg-white px-4 py-3 text-sm text-red-800">{t(submitError)}</p>}

        <GiftCardCreator
          isOpen={isGiftCardModalOpen}
          onClose={() => setGiftCardModalOpen(false)}
          form={form}
          settings={settings}
        />

        <div className="mb-6 rounded-lg border border-border bg-card p-4 text-sm">
          {userId ? (
            <p>{t("This order will appear in My Orders.")}</p>
          ) : (
            <>
              <h3 className="font-semibold">{t("Checking out as a guest")}</h3>
              <p className="mt-1">{t("Keep your full order reference and checkout email. Guest orders do not appear in My Orders.")}</p>
              <Link className="inline-block py-2 underline" href="/auth/login">{t("Sign in")}</Link>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 lg:gap-8">
          {/* Checkout Form */}
          <div className="xl:col-span-2">
            <Suspense fallback={<SkeletonBox className="h-80 w-full mb-4" />}>
              <form
                onSubmit={(event) => event.preventDefault()}
                className="space-y-6 lg:space-y-8"
              >
                {currentStep === 1 && (
                  <PersonalInformationStep form={form} onNext={nextStep} />
                )}
                {currentStep === 2 && (
                  <ShippingInformationStep
                    form={form}
                    onNext={nextStep}
                    onBack={prevStep}
                    expressEnabled={settings?.isExpressEnabled ?? false}
                    scheduledEnabled={settings?.isScheduledEnabled ?? false}
                    subtotal={calculations.subtotal}
                    isGiftCardEnabled={settings?.isGiftCardEnabled ?? false}
                    giftCardFeeAmount={Number(settings?.giftCardFee ?? 0)}
                    deliveryFlatRate={Number(settings?.deliveryFlatRate ?? 15)}
                    expressDeliveryFee={Number(settings?.expressDeliveryFee ?? 30)}
                    scheduledDeliveryFee={Number(settings?.scheduledDeliveryFee ?? 10)}
                    freeShippingThreshold={settings?.freeShippingThreshold ? Number(settings.freeShippingThreshold) : null}
                  />
                )}
                {currentStep === 3 && (
                  <PaymentStep
                    form={form}
                    onBack={prevStep}
                    onSubmit={() => form.handleSubmit(handleSubmit)()}
                    isProcessing={isProcessing}
                    total={calculations.total}
                    clientSecret={clientSecret}
                    orderId={orderId}
                    codFee={Number(settings?.codFee ?? 10)}
                  />
                )}
              </form>
            </Suspense>
          </div>

          {/* Order Summary */}
          <div className="xl:col-span-1">
            <Suspense fallback={<SkeletonBox className="h-80 w-full" />}>
              <OrderSummary
                items={items}
                subtotal={calculations.subtotal}
                deliveryFee={calculations.deliveryFee}
                codFee={calculations.codFee}
                tax={calculations.tax}
                total={calculations.total}
                couponDiscount={calculations.couponDiscount}
                vatRate={Number(settings?.vatRate ?? 5)}

                // Gift Card Props
                hasGiftCard={form.watch("hasGiftCard")}
                onGiftCardChange={(checked) => {
                  form.setValue("hasGiftCard", checked);
                  if (checked) setGiftCardModalOpen(true);
                }}
                onCustomizeGiftCard={() => setGiftCardModalOpen(true)}
                isGiftCardEnabled={settings?.isGiftCardEnabled ?? false}
                giftCardFeeAmount={Number(settings?.giftCardFee ?? 0)}
                giftCardFee={calculations.giftCardFee}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}
