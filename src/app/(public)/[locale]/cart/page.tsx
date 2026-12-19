"use client";

import AnalyticsView from "@/src/components/layout/AnalyticsView";
import { useMarketFormat, useTranslations } from "@/src/i18n/client";
import { useState } from "react";
import Link from "@/src/i18n/client";
import { ShoppingBag } from "lucide-react";
import { useQuery } from "@apollo/client";
import { GET_STORE_SETTINGS } from "@/src/modules/system/opration";
import { useCartStore } from "@/src/store/cartStore";
import { useProducts } from "@/src/hooks/useProducts";
import { useCoupon } from "@/src/hooks/useCoupon";
import { useAuth } from "@/src/hooks/useAuth";
import CartItem from "@/src/components/CartItem";

const stockFields = ["id", "quantity", "price"];

export default function CartPage() {
  const t = useTranslations();
  const { formatPrice } = useMarketFormat();
  const { items, updateQuantity, removeItem, appliedCoupon, couponDiscount, applyCoupon, removeCoupon } = useCartStore();
  const { data: user } = useAuth();
  const { validateCouponCode, isValidating } = useCoupon();
  const [code, setCode] = useState("");
  const [feedback, setFeedback] = useState("");
  const hasItems = items.length > 0;
  const stock = useProducts(stockFields, hasItems);
  const { data, error } = useQuery(GET_STORE_SETTINGS, { skip: !hasItems });
  const settings = data?.getStoreSettings;
  const subtotal = items.reduce((total, item) => total + item.product.price * item.quantity, 0);
  const discount = Math.min(subtotal, Math.max(0, couponDiscount));
  const threshold = settings?.freeShippingThreshold;
  const standard = settings ? (appliedCoupon?.discountType === "FREE_SHIPPING" || (threshold != null && subtotal >= Number(threshold)) ? 0 : Number(settings.deliveryFlatRate)) : null;
  const rate = settings ? Number(settings.vatRate) : null;
  const vat = rate === null ? null : Math.round((subtotal - discount) * rate) / 100;
  const availability = items.map(({ product, quantity }) => {
    const current = stock.data?.find((entry) => entry.id === product.id);
    if (product.id.startsWith("preview-")) return "This preview item is unavailable for purchase.";
    if (!Number.isSafeInteger(quantity) || quantity < 1) return "Remove the invalid cart item and add it again.";
    if (!stock.data) return null;
    if (!current || current.quantity < quantity) return "The requested quantity is unavailable.";
    if (current.price !== product.price) return "The price has changed. Remove this item and add it again from the catalog.";
    return null;
  });
  const canCheckout = Boolean(stock.data && !stock.isError && !availability.some(Boolean));
  return <div className="shopping-experience min-h-[65vh] px-5 py-8 sm:px-10 sm:py-12">
    <AnalyticsView event="view_cart" lines={items} />
    <div className="mx-auto max-w-[82rem]">
      <Link href="/products" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("Continue shopping")}</Link>
      <h1 className="shopping-title">{t("Shopping bag")}</h1>
      {!hasItems ? <section className="shopping-panel mt-6 grid justify-items-center gap-4 px-5 py-16 text-center">
        <ShoppingBag size={32} aria-hidden="true" /><h2 className="font-cormorant text-3xl">{t("Your bag is empty")}</h2>
        <Link className="shopping-action" href="/products">{t("Explore fragrances")}</Link>
      </section> : <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-label={t("Items in your bag")} className="shopping-panel divide-y divide-perfume-sand">
          {items.map((item, index) => <CartItem key={item.product.id} item={item} issue={availability[index]}
            availableQuantity={stock.data?.find((p) => p.id === item.product.id)?.quantity}
            handleUpdateQuantity={(id, quantity) => updateQuantity(id, quantity, stock.data?.find((p) => p.id === id)?.quantity)} handleRemoveItem={removeItem} />)}
        </section>
        <aside aria-labelledby="bag-summary" className="shopping-panel self-start p-5 sm:p-7">
          <h2 id="bag-summary" className="font-cormorant text-3xl font-semibold">{t("Bag summary")}</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div className="flex justify-between gap-2"><dt>{t("Subtotal")}</dt><dd><bdi>{formatPrice(subtotal)}</bdi></dd></div>
            {discount > 0 && <div className="flex justify-between gap-2"><dt>{t("Discount")}</dt><dd><bdi>{formatPrice(discount)}</bdi></dd></div>}
            <div className="flex justify-between gap-2"><dt>{t("Standard delivery estimate")}</dt><dd>{standard === null ? t("At checkout") : standard === 0 ? t("Free") : <bdi>{formatPrice(standard)}</bdi>}</dd></div>
            <div className="flex justify-between gap-2"><dt>{t("Estimated VAT")}{rate !== null ? ` (${rate}%)` : ""}</dt><dd>{vat === null ? t("At checkout") : <bdi>{formatPrice(vat)}</bdi>}</dd></div>
            {standard !== null && vat !== null && <div className="flex justify-between gap-2 border-t border-perfume-sand pt-3 font-semibold"><dt>{t("Estimated total")}</dt><dd><bdi>{formatPrice(subtotal - discount + standard + vat)}</bdi></dd></div>}
          </dl>
          <p className="mt-3 text-sm">{t(error ? "Delivery estimates aren’t available. Charges are confirmed at checkout." : "Delivery and payment options can change the final total.")}</p>
          {appliedCoupon ? <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm"><span>{t("Code:")} {appliedCoupon.code}{t(". Reapply after changing the bag.")}</span><button className="min-h-11 underline" type="button" onClick={removeCoupon}>{t("Remove code")}</button></div>
            : <form className="mt-4" onSubmit={async (event) => {
              event.preventDefault();
              const requested = code.trim();
              if (!requested || isValidating) return;
              const result = await validateCouponCode(requested, subtotal, user?.id ?? "");
              if (useCartStore.getState().items !== items) { setFeedback("The bag changed. Apply the code again."); return; }
              if (result.isValid && result.coupon) { applyCoupon(result.coupon); setCode(""); setFeedback("Code applied."); }
              else setFeedback(result.error || "This code could not be applied.");
            }}>
              <label htmlFor="bag-code" className="text-sm font-semibold">{t("Promo code")}</label>
              <div className="mt-1 flex gap-2"><input id="bag-code" className="min-h-11 min-w-0 flex-1 border border-perfume-sand px-2" value={code} onChange={(event) => setCode(event.target.value)} /><button type="submit" className="border border-perfume-sand px-3" disabled={!code.trim() || isValidating}>{isValidating ? "Checking…" : t("Apply")}</button></div>
            </form>}
          <p role="status" className="mt-3 text-sm">{feedback === "Code applied." && !appliedCoupon ? "" : t(feedback)}</p>
          {canCheckout ? <Link href="/checkout" className="shopping-action mt-4 w-full">{t("Continue to checkout")}</Link>
            : <p role="status" className="mt-5 text-sm">{stock.isError ? "Availability couldn’t be checked." : availability.some(Boolean) ? "Review the items marked above." : "Checking availability…"}</p>}
          {stock.isError && <button type="button" className="min-h-11 underline" onClick={() => void stock.refetch()}>{t("Check again")}</button>}
        </aside>
      </div>}
    </div>
  </div>;
}
