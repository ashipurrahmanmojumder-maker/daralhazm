"use client";

import { stripeConfirmationLabel } from "@/src/lib/order-presentation";
import { useTranslations } from "@/src/i18n/client";
import { Suspense, useEffect, useState } from "react";
import Link from "@/src/i18n/client";
import { useSearchParams } from "next/navigation";
import { GET_ORDER_BY_ID, GET_ORDER_BY_ID_WITH_ANALYTICS } from "@/src/modules/order/operations";
import { GET_STORE_SETTINGS } from "@/src/modules/system/opration";
import { useQuery } from "@apollo/client";
import Loading from "@/src/components/layout/Loading";
import SuccessPage from "./SuccessPage";
import { useCartStore } from "@/src/store/cartStore";
import { checkoutAttemptStorageKey, checkoutCartSnapshot, stripeCartStorageKey } from "@/src/lib/checkout-browser";
import { canTrackAnalytics, trackPurchase } from "@/src/lib/analytics/browser";

function CheckoutSuccessContent() {
  const t = useTranslations();
  const searchParams = useSearchParams();
  const orderId = searchParams?.get("orderId");
  const [lookup, setLookup] = useState<{ id: string; email?: string; includeAnalytics: boolean }>();

  useEffect(() => {
    if (!orderId) return;
    let email: string | undefined;
    try {
      email = sessionStorage.getItem(`checkout-email:${orderId}`) ?? undefined;
    } catch {
      // An authenticated order can still be looked up without browser storage.
    }
    setLookup({ id: orderId, email, includeAnalytics: canTrackAnalytics() });
  }, [orderId]);

  const orderQuery = lookup?.includeAnalytics ? GET_ORDER_BY_ID_WITH_ANALYTICS : GET_ORDER_BY_ID;
  const { data, loading, refetch } = useQuery(orderQuery, {
    variables: { id: orderId, email: lookup?.email },
    skip: !orderId || lookup?.id !== orderId,
    fetchPolicy: "no-cache",
  });

  const { data: settingsData } = useQuery(GET_STORE_SETTINGS);
  const order = data?.orderById;
  const pending = order?.paymentMethod === "STRIPE" && order.paymentStatus === "PENDING";
  const paidOrderId = order?.paymentMethod === "STRIPE" && order.paymentStatus === "PAID" ? order.id : undefined;
  const purchase = order?.analyticsPurchase;

  useEffect(() => {
    if (purchase) void trackPurchase(purchase);
  }, [purchase]);

  useEffect(() => {
    if (!pending) return;
    const interval = window.setInterval(() => { void refetch().catch(() => {}); }, 4000);
    const timeout = window.setTimeout(() => window.clearInterval(interval), 30000);
    return () => { window.clearInterval(interval); window.clearTimeout(timeout); };
  }, [pending, refetch]);

  useEffect(() => {
    if (!paidOrderId) return;
    try {
      const submitted = JSON.parse(sessionStorage.getItem(stripeCartStorageKey) ?? "null");
      if (submitted?.orderId !== paidOrderId) return;
      const cart = useCartStore.getState();
      if (submitted.cart === checkoutCartSnapshot(cart.items)) cart.clearCart();
      sessionStorage.removeItem(stripeCartStorageKey);
      sessionStorage.removeItem(checkoutAttemptStorageKey);
    } catch {
      // Payment status is independent of browser storage.
    }
  }, [paidOrderId]);

  if (orderId && (loading || lookup?.id !== orderId)) return <Loading />;
  const settings = settingsData?.getStoreSettings;

  if (!order || order.id !== orderId) {
    return (
      <section className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{t("Order details unavailable")}</h1>
        <Link className="mt-4 inline-block underline" href={orderId ? `/track-order?orderId=${encodeURIComponent(orderId)}` : "/track-order"}>{t("Track your order")}</Link>
      </section>
    );
  }

  const paymentLabel = order.paymentMethod === "STRIPE"
    ? stripeConfirmationLabel(order.paymentStatus)
    : null;
  if (paymentLabel) {
    return (
      <section className="mx-auto max-w-lg px-4 py-16 text-center" role="status">
        <h1 className="text-2xl font-semibold">{t(paymentLabel)}</h1>
        <Link className="mt-4 inline-block underline" href={orderId ? `/track-order?orderId=${encodeURIComponent(orderId)}` : "/track-order"}>{t("Track your order")}</Link>
      </section>
    );
  }
  return <SuccessPage order={order} settings={settings} canDownloadInvoice={!lookup?.email} />;
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}
