"use client";

import { trackItems } from "@/src/lib/analytics/browser";
import { useState, useCallback, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@apollo/client";
import { useLocaleRouter as useRouter } from "@/src/i18n/client";
import { toast } from "sonner";
import { useCartStore } from "../store/cartStore";
import { CREATE_ORDER } from "../modules/order/operations";
import { GET_STORE_SETTINGS } from "../modules/system/opration";
import { csrfFetch } from "../lib/csrf-fetch";
import { checkoutAttemptStorageKey, checkoutCartSnapshot, stripeCartStorageKey } from "../lib/checkout-browser";
import {
  checkoutSchema,
  type CheckoutFormData,
  type CheckoutCalculations,
} from "../types/checkout";

async function checkoutAttemptId(input: string) {
  const id = crypto.randomUUID();
  try {
    if (typeof sessionStorage === "undefined") return id;
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
    const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const stored = JSON.parse(sessionStorage.getItem(checkoutAttemptStorageKey) ?? "null");
    if (stored?.fingerprint === fingerprint && typeof stored.id === "string") return stored.id;
    sessionStorage.setItem(checkoutAttemptStorageKey, JSON.stringify({ fingerprint, id }));
  } catch {
    // The in-memory attempt still covers missing responses in this tab.
  }
  return id;
}

// Initialize Stripe
export function useCheckout(userId?: string) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState("");
  const [clientSecret] = useState<string | null>(null);
  const submitting = useRef(false);
  const completedCod = useRef<{ input: string; id: string } | null>(null);
  const checkoutAttempt = useRef<{ input: string; id: string } | null>(null);
  const pendingCardOrder = useRef<{ input: string; id: string } | null>(null);

  const { items, getTotalPrice, clearCart, appliedCoupon, couponDiscount } =
    useCartStore();
  const router = useRouter();
  const [createOrder] = useMutation(CREATE_ORDER);

  // Fetch store settings for fee configuration
  const { data: settingsData, loading: settingsLoading, error: settingsError, refetch: refetchSettings } = useQuery(GET_STORE_SETTINGS);
  const settings = settingsData?.getStoreSettings;

  const form = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      deliveryType: "STANDARD",
      paymentMethod: "COD",
      hasGiftCard: false,
    },
  });

  const { watch } = form;
  const deliveryType = watch("deliveryType");
  const paymentMethod = watch("paymentMethod");
  const hasGiftCard = watch("hasGiftCard");

  const subtotal = getTotalPrice();
  const calculateTotals = useCallback((): CheckoutCalculations => {
    // Dynamic Delivery Fee
    let deliveryFee = 0;
    if (deliveryType === "EXPRESS") {
      deliveryFee = Number(settings?.expressDeliveryFee ?? 30);
    } else if (deliveryType === "SCHEDULED") {
      deliveryFee = Number(settings?.scheduledDeliveryFee ?? 10);
    } else {
      // STANDARD
      const threshold = settings?.freeShippingThreshold ? Number(settings.freeShippingThreshold) : null;
      if (threshold !== null && subtotal >= threshold) {
        deliveryFee = 0;
      } else {
        deliveryFee = Number(settings?.deliveryFlatRate ?? 15);
      }
    }

    // Apply free shipping coupon
    if (appliedCoupon?.discountType === "FREE_SHIPPING") {
      deliveryFee = 0;
    }

    // Gift Card Fee
    const giftCardFee = (hasGiftCard && settings?.isGiftCardEnabled) ? Number(settings.giftCardFee) : 0;

    const vatRate = Number(settings?.vatRate ?? 5) / 100;
    const tax = Number(((subtotal - couponDiscount) * vatRate).toFixed(2));
    const codFee = paymentMethod === "COD" ? Number(settings?.codFee ?? 10) : 0;
    const total = Number((subtotal - couponDiscount + deliveryFee + tax + codFee + giftCardFee).toFixed(2));

    return {
      subtotal: Number(subtotal.toFixed(2)),
      deliveryFee: Number(deliveryFee.toFixed(2)),
      tax,
      codFee: Number(codFee.toFixed(2)),
      total,
      couponDiscount: Number(couponDiscount.toFixed(2)),
      giftCardFee: Number(giftCardFee.toFixed(2))
    };
  }, [
    deliveryType,
    paymentMethod,
    hasGiftCard,
    settings,
    subtotal,
    appliedCoupon,
    couponDiscount,
  ]);

  // useCheckout.ts (handleSubmit অংশ)
  const handleSubmit = useCallback(
    async (data: CheckoutFormData) => {
      if (submitting.current) return;
      if (items.some((item) => item.product.id.startsWith("preview-"))) {
        setSubmitError("Development preview items cannot be checked out.");
        return;
      }

      trackItems("add_payment_info", items, { payment_type: data.paymentMethod });
      submitting.current = true;
      setSubmitError(null);
      setIsProcessing(true);

      try {
        const { total, deliveryFee, codFee, couponDiscount, tax, giftCardFee } =
          calculateTotals();

        const isGuest = !userId || userId === "";
        const checkoutData = {
          ...data,

          userId: isGuest ? undefined : userId,
          couponCode: appliedCoupon?.code,
          totalAmount: Number(total.toFixed(2)),
          items: items.map((item: any) => ({
            productId: item.product.id,
            quantity: item.quantity,
            price: item.product.price,
            size: item.size, // Pass size
            color: item.color, // Pass color
          })),
          deliveryCost: Number(deliveryFee.toFixed(2)),
          codFee: Number(codFee.toFixed(2)),
          vatAmount: Number(tax.toFixed(2)),
          discount: Number(couponDiscount?.toFixed(2)),
          giftCardFee: Number((giftCardFee || 0).toFixed(2)),
          hasGiftCard: !!data.hasGiftCard,
          giftCardSize: data.giftCardSize,
          giftCardTheme: data.giftCardTheme,
          giftRecipient: data.giftRecipient,
          giftSender: data.giftSender,
          giftMessage: data.giftMessage,
          isGuest,
        };

        // A response from order creation can succeed before Stripe initiation
        // fails. Retry the same order on this page when the input is unchanged.
        const input = JSON.stringify(checkoutData);
        // A delayed navigation can leave a previous submit callback active.
        // Retry the confirmation page, never a second mutation for that input.
        if (completedCod.current?.input === input) {
          router.push(`/checkout/success?orderId=${encodeURIComponent(completedCod.current.id)}`);
          return;
        }
        if (checkoutAttempt.current?.input !== input) {
          checkoutAttempt.current = { input, id: await checkoutAttemptId(input) };
        }
        const previous = pendingCardOrder.current;
        let order: { id: string };
        if (data.paymentMethod === "STRIPE" && previous?.input === input) {
          order = { id: previous.id };
        } else {
          const res = await createOrder({ variables: {
            input: { ...checkoutData, checkoutAttemptId: checkoutAttempt.current.id },
          } });
          if (!res.data?.createOrder?.id) throw new Error("Failed to create order");
          order = res.data.createOrder;
          pendingCardOrder.current = data.paymentMethod === "STRIPE" ? { input, id: order.id } : null;
        }
        setOrderId(order.id);
        if (isGuest) {
          try {
            sessionStorage.setItem(`checkout-email:${order.id}`, data.email);
          } catch {
            // The tracking page remains available when storage is disabled.
          }
        }

        // 2 COD handling
        if (data.paymentMethod === "COD") {
          completedCod.current = { input, id: order.id };
          checkoutAttempt.current = null;
          try { sessionStorage.removeItem(checkoutAttemptStorageKey); } catch {}
          clearCart();
          toast.success("Order Successful");
          const successUrl = `/checkout/success?orderId=${encodeURIComponent(order.id)}`;
          router.push(successUrl);
          return;
        }

        // 3️⃣ Stripe handling: create PaymentIntent via backend
        const piRes = await csrfFetch("/api/payment-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: order.id,
            email: checkoutData.email,
          }),
        });

        const { checkoutUrl } = await piRes.json();
        if (!piRes.ok || typeof checkoutUrl !== "string") throw new Error("Failed to create Stripe session");
        try {
          sessionStorage.setItem(stripeCartStorageKey, JSON.stringify({ orderId: order.id, cart: checkoutCartSnapshot(items) }));
        } catch {
          // Keep the cart if browser storage is unavailable.
        }
        // 4 Redirect user to Stripe Checkout
        window.location.href = checkoutUrl;
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "";
        const friendly = /stock|refresh your cart/i.test(message)
          ? "An item's availability or price changed. Review your shopping bag."
          : /Stripe/i.test(message)
            ? "Card checkout could not start. Try again with the same order details."
            : /coupon/i.test(message)
              ? "The promo code could not be applied. Review the code and try again."
              : "Checkout could not complete. Check your details and try again.";
        setSubmitError(friendly);
      } finally {
        submitting.current = false;
        setIsProcessing(false);
      }
    },
    [userId, items, appliedCoupon, calculateTotals, createOrder, clearCart, router]
  );

  const nextStep = useCallback(() => {
    if (currentStep === 2) trackItems("add_shipping_info", items, { shipping_tier: deliveryType });
    setCurrentStep((prev) => Math.min(prev + 1, 3));
  }, [currentStep, deliveryType, items]);

  const prevStep = useCallback(() => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  }, []);

  return {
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
  };
}
