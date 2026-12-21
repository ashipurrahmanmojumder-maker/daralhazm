"use client";

import { orderTotalLabel } from "@/src/lib/order-presentation";
import { toast } from "sonner";

import { useMarketFormat, useTranslations } from "@/src/i18n/client";
import Button from "@/src/components/ui/button";
import { handleDownload } from "@/src/lib/utils";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle,
  Gift,
  Mail,
  Package,
  Phone,
  Truck,
  Download,
  Calendar,
} from "lucide-react";
import Link from "@/src/i18n/client";

interface OrderItem {
  id: string;
  quantity: number;
  price: number;
  size?: string;
  color?: string;
  product: {
    name: string;
  };
}

interface Order {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  emirate: string;
  postalCode?: string;
  paymentMethod: string;
  paymentStatus: string;
  cardLast4?: string;
  deliveryType: string;
  deliveryDate?: string;
  deliveryTime?: string;
  specialInstructions?: string;
  status: string;
  totalAmount: number;
  vatAmount?: number;
  codFee?: number;
  discount?: number;
  deliveryCost?: number;
  createdAt: string;
  items: OrderItem[];
  hasGiftCard?: boolean;
  giftCardFee?: number;
}

export default function SuccessPage({ order, settings, canDownloadInvoice }: {
  order: Order;
  settings?: any;
  canDownloadInvoice: boolean;
}) {
  const t = useTranslations();
  const { formatPrice, formatDate } = useMarketFormat();
  return (
    <div className="shopping-experience min-h-[65vh] pb-16 pt-8">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        {/* --- Success Header --- */}
        <header className="text-center mb-12">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-6"
          >
            <CheckCircle className="w-10 h-10 text-primary" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <h1 className="shopping-title mb-3">{t("Order Confirmed")}            </h1>
            <p className="text-muted-foreground text-lg max-w-md mx-auto">{t("Thank you,")}{" "}
              <span className="text-foreground font-medium">
                {order.firstName}
              </span>{t(". Your fragrance order has been received.")}            </p>

            <div className="flex flex-wrap justify-center gap-3 mt-8 print:hidden">
              {canDownloadInvoice && <Button
                onClick={() => handleDownload(order.id).catch(() => toast.error(t("Invoice unavailable. Please try again.")))}
                variant="luxury"
                className="gap-2"
              >
                <Download className="w-4 h-4" />{t("Download Invoice")}              </Button>}
              <Link href={`/track-order?orderId=${encodeURIComponent(order.id)}`}>
                <Button variant="outline" className="bg-background">{t("Track Status")}                </Button>
              </Link>
            </div>
          </motion.div>
        </header>

        <div className="grid grid-cols-1 gap-8">
          {/* --- Main Order Card --- */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="shopping-panel overflow-hidden"
          >
            {/* Order Meta Header */}
            <div className="bg-muted/30 px-8 py-6 border-b border-border flex flex-wrap justify-between items-center gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">{t("Order Number")}                </p>
                <p className="break-all text-lg font-medium"><bdi dir="ltr">{order.id}</bdi></p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">{t("Order Date")}                </p>
                <p className="text-lg font-medium">
                  {formatDate(order.createdAt)}
                </p>
              </div>
            </div>

            <div className="p-8">
              {/* Items List */}
              <div className="space-y-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">{t("Purchased Items")}                </h3>
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between items-start gap-4"
                  >
                    <div className="flex gap-4">
                      <div className="w-12 h-12 bg-muted rounded-xl flex items-center justify-center flex-shrink-0">
                        <Package className="w-6 h-6 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          {item.product.name}
                        </p>
                        <div className="flex gap-3 text-sm text-muted-foreground mt-0.5">
                          <span>{t("Qty:")} {item.quantity}</span>
                          {item.size && (
                            <span className="flex items-center gap-1 before:content-['•'] before:mr-2">{t("Size:")} {item.size}
                            </span>
                          )}
                          {item.color && (
                            <span className="flex items-center gap-1 before:content-['•'] before:mr-2">{t("Color:")} {item.color}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <p className="font-medium">
                      {formatPrice(item.price * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Order Summary */}
              <div className="mt-10 pt-8 border-t border-border grid grid-cols-1 md:grid-cols-2 gap-10">
                {/* Delivery Info */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-primary">
                    <Truck className="w-5 h-5" />
                    <h4 className="font-semibold uppercase tracking-tight text-sm">{t("Delivery Details")}                    </h4>
                  </div>
                  <div className="text-sm space-y-1 text-muted-foreground">
                    <p className="text-foreground font-medium">
                      {order.firstName} {order.lastName}
                    </p>
                    <p>{order.address}</p>
                    <p>
                      {order.city}, {order.emirate}
                    </p>
                    <div className="pt-2 flex flex-col gap-1">
                      <span className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5" />{" "}
                        {formatDate(order.deliveryDate)}
                      </span>
                      <span className="text-foreground font-medium italic">
                        {order.deliveryTime}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Totals */}
                <div className="bg-muted/20 rounded-2xl p-6 space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{t("Subtotal")}</span>
                    <span>
                      {formatPrice(
                        order.totalAmount +
                        (order.discount || 0) -
                        (order.deliveryCost || 0) -
                        (order.codFee || 0) -
                        (order.vatAmount || 0) -
                        (order.giftCardFee || 0)
                      )}
                    </span>
                  </div>
                  {order.vatAmount ? (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t("VAT (")}{settings?.vatRate || 5}%)</span>
                      <span>{formatPrice(order.vatAmount)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{t("Delivery")}</span>
                    <span
                      className={
                        order.deliveryCost === 0
                          ? "text-green-600 font-medium"
                          : ""
                      }
                    >
                      {order.deliveryCost && order.deliveryCost > 0
                        ? formatPrice(order.deliveryCost)
                        : t("Free")}
                    </span>
                  </div>
                  {order.codFee ? (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t("COD Fee")}</span>
                      <span>{formatPrice(order.codFee)}</span>
                    </div>
                  ) : null}
                  {order.giftCardFee ? (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5" /> {t("Gift Card Fee")}                      </span>
                      <span>{formatPrice(order.giftCardFee)}</span>
                    </div>
                  ) : null}
                  {order.discount ? (
                    <div className="flex justify-between text-sm text-green-600">
                      <span>{t("Discount Applied")}</span>
                      <span>-{formatPrice(order.discount)}</span>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap justify-between gap-2">
                    <span>{t("Payment")}</span>
                    <span>{t(order.paymentMethod)} · {t(order.paymentStatus || "Unknown")}</span>
                  </div>
                  <div className="border-t border-border pt-3 flex justify-between items-center">
                    <span className="font-bold text-foreground">{t(orderTotalLabel(order.paymentStatus))}                    </span>
                    <span className="text-2xl font-bold text-primary font-cormorant">
                      {formatPrice(order.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          {/* --- Next Steps Timeline --- */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="shopping-panel p-5 md:p-8">
              <h3 className="font-cormorant text-2xl font-bold mb-6">{t("Follow your order")}              </h3>
              <div className="space-y-6 relative before:absolute before:start-[15px] before:top-2 before:bottom-2 before:w-[2px] before:bg-muted">
                {[
                  { t: "Preparation", d: "Use your order reference to check its current status." },
                  {
                    t: "Status updates",
                    d: "Your order status updates when it moves to the next stage.",
                  },
                  { t: "Delivery tracking", d: "See available tracking details on the tracking page." },
                ].map((step, i) => (
                  <div key={i} className="flex gap-4 relative z-10">
                    <div className="w-8 h-8 rounded-full bg-background border-2 border-primary flex items-center justify-center text-xs font-bold text-primary">
                      {i + 1}
                    </div>
                    <div>
                      <h4 className="font-medium text-sm">{t(step.t)}</h4>
                      <p className="text-xs text-muted-foreground">{t(step.d)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* --- Support & Help --- */}
            <div className="flex flex-col gap-6">
              <div className="bg-card border border-border p-6 rounded-3xl flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-primary/10 rounded-lg text-primary">
                    <Phone className="w-5 h-5" />
                  </div>
                  <h3 className="font-semibold">{t("Support")}</h3>
                </div>
                <p className="text-sm text-muted-foreground mb-4">{t("Questions about your order? Contact our customer care team.")}                </p>
                <div className="space-y-2 text-sm font-medium">
                  {settings?.phoneNumber && (
                    <p className="flex items-center gap-2">
                      <Phone className="w-4 h-4" /> {settings.phoneNumber}
                    </p>
                  )}
                  {settings?.supportEmail && (
                    <p className="flex items-center gap-2">
                      <Mail className="w-4 h-4" /> {settings.supportEmail}
                    </p>
                  )}
                  <Link href="/contact" className="text-primary hover:underline">{t("Contact us")}                  </Link>
                </div>
              </div>

              <div className="bg-primary text-primary-foreground p-6 rounded-3xl flex items-center justify-between">
                <div>
                  <h3 className="font-bold">{t("Discover more fragrances")}</h3>
                  <p className="text-xs opacity-80">{t("Explore the DAR AL-HAZM collection.")}                  </p>
                </div>
                <Link href="/products" aria-label={t("Explore the perfume collection")}>
                  <Gift className="w-8 h-8 opacity-50" />
                </Link>
              </div>
            </div>
          </section>

          <div className="flex justify-center gap-4 print:hidden">
            <Link href="/products">
              <Button variant="ghost" className="gap-2 group">
                <ArrowRight className="w-4 h-4 rotate-180 transition-transform group-hover:-translate-x-1" />{t("Continue Shopping")}              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
