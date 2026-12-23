"use client";

import {
  User,
  MapPin,
  CreditCard,
  Truck,
  Package,
  Calendar,
  Clock,
  FileText,
  Phone,
  Mail,
  Edit3,
  X,
  CheckCircle,
  AlertCircle,
  XCircle,
  Copy,
  Download,
  ChevronLeft,
  Gift,
} from "lucide-react";
import { gql, useQuery, useMutation } from "@apollo/client";
import { useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import CodLifecycle from "@/src/components/admin/CodLifecycle";
import { toast } from "sonner";
import Image from "next/image";
import cloudinaryLoader from "@/src/lib/imageLoader";
import { customerName, orderDate, orderReference, orderThumbnail } from "@/src/lib/admin-orders";
import { formatInvoiceCurrency, invoiceAmounts } from "@/src/lib/order-presentation";
import { handleDownload } from "@/src/lib/utils";
import { GET_ADMIN_ORDER_BY_ID } from "@/src/modules/order/operations";
import Button from "@/src/components/ui/button";
import { csrfFetch } from "@/src/lib/csrf-fetch";
import { toAedMinorUnits } from "@/src/lib/checkout-money";

// --- GraphQL Mutation ---
const UPDATE_ORDER_STATUS = gql`
  mutation updateOrderStatus($id: ID!, $status: OrderStatus!) {
    updateOrderStatus(id: $id, status: $status) {
      id
      status
    }
  }
`;

// --- Types ---
interface OrderItem {
  id: string;
  quantity: number;
  price: number;
  size?: string;
  color?: string;
  product: {
    name: string;
    featuredImage: number;
    images: { url: string }[];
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
  createdAt: string;
  items: OrderItem[];
  deliveryCost: number;
  codFee: number;
  vatAmount: number;
  discount: number;
  hasGiftCard: boolean;
  giftCardFee: number;
  giftCardSize?: string;
  giftCardTheme?: string;
  giftRecipient?: string;
  giftSender?: string;
  giftMessage?: string;
}

type LifecycleRecord = {
  paymentAttempts: { id: string; state: string; refunds: { id: string; state: string; amountMinor: number }[] }[];
  codCollections: { id: string; state: string; amountMinor: number; courierReference: string | null }[];
};

// --- Helper Components ---

// Status Badge with Semantic Colors
const StatusBadge = ({
  status,
}: {
  status: string;
}) => {
  const s = status.toLowerCase();

  let styles = "bg-muted text-muted-foreground border-border";
  let Icon = AlertCircle;

  if (s === "delivered" || s === "completed" || s === "paid") {
    styles = "bg-green-500/10 text-green-800 dark:text-green-300 border-green-500/20"; // Semantic Success
    Icon = CheckCircle;
  } else if (s === "pending") {
    styles = "bg-orange-500/10 text-orange-800 dark:text-orange-300 border-orange-500/20"; // Semantic Warning
    Icon = Clock;
  } else if (s === "processing" || s === "shipped") {
    styles = "bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-500/20"; // Semantic Info
    Icon = Truck;
  } else if (s === "cancelled" || s === "failed" || s === "refunded") {
    styles = "bg-destructive/10 text-destructive border-destructive/20"; // Semantic Error
    Icon = XCircle;
  }

  return (
    <span
      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${styles}`}
    >
      <Icon className="w-3.5 h-3.5" />
      {status.toUpperCase()}
    </span>
  );
};

function ItemPhoto({ product }: { product: OrderItem["product"] }) {
  const url = orderThumbnail(product);
  const [failed, setFailed] = useState<string>();
  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
      {url && failed !== url
        ? <Image loader={cloudinaryLoader} src={url} width={64} height={64} alt=""
            className="h-full w-full object-contain" onError={() => setFailed(url)} />
        : <Package className="h-7 w-7 text-muted-foreground" aria-label="No photo available" />}
    </div>
  );
}

// Copy Button Component
const CopyButton = ({ text, label }: { text: string; label: string }) => (
  <button
    aria-label={`Copy ${label}`}
    onClick={async () => {
      try {
        await navigator.clipboard.writeText(text);
        toast.success(`${label} copied to clipboard`);
      } catch {
        toast.error("Clipboard unavailable. Select the text to copy it.");
      }
    }}
    className="p-1.5 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground transition-colors"
    title={`Copy ${label}`}
  >
    <Copy className="w-3.5 h-3.5" />
  </button>
);

// Loading Skeleton
const OrderSkeleton = () => (
  <div className="max-w-7xl mx-auto p-4 sm:p-8 space-y-6">
    <div className="h-8 w-32 bg-muted animate-pulse rounded" />
    <div className="flex flex-col md:flex-row gap-6">
      <div className="flex-1 space-y-6">
        <div className="h-48 bg-card animate-pulse rounded-xl" />
        <div className="h-96 bg-card animate-pulse rounded-xl" />
      </div>
      <div className="w-full md:w-80 space-y-6">
        <div className="h-40 bg-card animate-pulse rounded-xl" />
        <div className="h-40 bg-card animate-pulse rounded-xl" />
      </div>
    </div>
  </div>
);

export default function OrderDetails() {
  const params = useParams();
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [collected, setCollected] = useState("");
  const [courierReference, setCourierReference] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const [reconciling, setReconciling] = useState(false);
  const [refundResult, setRefundResult] = useState("");
  const [lifecycle, setLifecycle] = useState<LifecycleRecord | null>(null);

  const { data, loading, error, refetch } = useQuery(GET_ADMIN_ORDER_BY_ID, {
    variables: { id: params.id },
    fetchPolicy: "no-cache",
    notifyOnNetworkStatusChange: true,
  });

  const [updateOrderStatus, { loading: updating }] = useMutation(
    UPDATE_ORDER_STATUS,
    {
      onCompleted: () => {
        toast.success("Order status updated successfully");
        setIsEditing(false);
        setNewStatus("");
        refetch();
      },
      onError: () => toast.error("Order status could not be updated. Refresh the order and try again."),
    }
  );

  const order: Order = data?.orderById;
  const cancellations = process.env.NODE_ENV === "development" ? ["CANCELLED"] : [];
  const nextStatuses = order?.paymentMethod === "COD" && order.paymentStatus === "PENDING"
    ? ({ PENDING: ["PROCESSING", ...cancellations], PROCESSING: ["SHIPPED", ...cancellations], SHIPPED: ["DELIVERED"] } as Record<string, string[]>)[order.status] ?? []
    : order?.paymentMethod === "STRIPE" && order.paymentStatus === "PAID"
      ? ({ PROCESSING: ["SHIPPED"], SHIPPED: ["DELIVERED"] } as Record<string, string[]>)[order.status] ?? []
      : [];

  const reconcile = async (action: "inspect" | "reconcile-expiry" | "cancel-stripe" | "reconcile-refund" | "request-refund" | "record-cod") => {
    if (reconciling) return;
    const collectedMinor = collected.trim() ? toAedMinorUnits(Number(collected)) : null;
    if (action === "record-cod" && collectedMinor === null) {
      toast.error("Enter the exact AED amount collected");
      return;
    }
    const amountMinor = refundAmount.trim() ? toAedMinorUnits(Number(refundAmount)) : null;
    if (action === "request-refund" && !amountMinor) {
      toast.error("Enter a positive AED refund amount");
      return;
    }
    if (action === "request-refund" && !window.confirm(`Queue an AED ${(amountMinor! / 100).toFixed(2)} sandbox refund?`)) return;
    if (action === "cancel-stripe" && !window.confirm("Cancel the unpaid sandbox checkout?")) return;
    const fingerprint = JSON.stringify([action, order.id, collectedMinor, amountMinor, courierReference]);
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
    setReconciling(true);
    try {
      const response = await csrfFetch("/api/admin/order-lifecycle", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, orderId: order.id, collectedMinor, amountMinor, confirmed: true,
          requestKey: attempt.current.key, courierReference }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (action === "inspect") {
        setLifecycle(result);
        return;
      }
      setLifecycle(null);
      if (action === "reconcile-refund") {
        setRefundResult(`${result.state === "full" ? "Fully refunded" : result.state === "partial" ? "Partially refunded" : "No successful refunds"} · AED ${(result.refundedMinor / 100).toFixed(2)}`);
      } else if (action === "request-refund") {
        toast.success("Refund request recorded");
        setRefundAmount("");
      } else if (result.state === "DISCREPANCY") {
        toast.error("Cash collection discrepancy recorded. Payment remains pending.");
      } else {
        toast.success("Order reconciled");
      }
      attempt.current = null;
      await refetch();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "Order reconciliation failed");
    } finally {
      setReconciling(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!newStatus) return;
    try {
      await updateOrderStatus({
        variables: { id: order?.id, status: newStatus },
      });
    } catch {
      // The mutation error handler reports the failure.
    }
  };

  if (loading) return <OrderSkeleton />;

  if (error || !order) {
    const temporarilyUnavailable = Boolean(error && !error.graphQLErrors.some(({ message }) => message === "Order not found"));
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-4">
        <div className="bg-destructive/10 p-4 rounded-full mb-4">
          <XCircle className="h-10 w-10 text-destructive" />
        </div>
        <h2 className="text-2xl font-bold text-foreground mb-2">
          {temporarilyUnavailable ? "Order details unavailable" : "Order Not Found"}
        </h2>
        <p className="text-muted-foreground mb-6">
          {temporarilyUnavailable ? "Try loading this order again." : "The order could not be found."}
        </p>
        {temporarilyUnavailable && <Button className="mb-3" onClick={() => void refetch().catch(() => undefined)}>Try again</Button>}
        <Button variant="outline" onClick={() => router.back()}>
          <ChevronLeft className="w-4 h-4 mr-2" /> Go Back
        </Button>
      </div>
    );
  }

  const amounts = invoiceAmounts(order);
  return (
    <div className="mx-auto max-w-screen-2xl space-y-4 pb-4 [overflow-wrap:anywhere]">
      {/* Header Section */}
      <div className="rounded-xl border border-border bg-card">
        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-cormorant font-bold text-foreground">
                  Order {orderReference(order.id)}
                </h1>
                <span className="sr-only">Order status</span><StatusBadge status={order.status} />
                {order.hasGiftCard && (
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border bg-purple-500/10 text-purple-600 border-purple-500/20">
                    Gift Card Included
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="w-4 h-4" />
                <span>
                  Placed on {orderDate(order.createdAt)}
                </span>
                <span className="text-border">|</span>
                <span className="font-mono text-xs">{order.id}</span>
                <CopyButton text={order.id} label="Order ID" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Download Invoice */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownload(order.id).catch(() => toast.error("Invoice unavailable. Please try again."))}
                className="bg-background hover:bg-muted"
              >
                <Download className="w-4 h-4 mr-2" />
                Invoice
              </Button>

              {/* Update Status Dialog */}
              <CodLifecycle key={[order.id, order.status, order.paymentStatus].join("-")} order={order} refresh={() => refetch()}>
              {nextStatuses.length > 0 && <Dialog.Root open={isEditing} onOpenChange={setIsEditing}>
                <Dialog.Trigger asChild>
                  <Button variant="luxury" size="sm">
                    <Edit3 className="w-4 h-4 mr-2" />
                    Update Status
                  </Button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50" />
                  <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-card p-6 shadow-2xl rounded-xl border border-border z-50">
                    <div className="flex items-center justify-between mb-4">
                      <Dialog.Title className="text-lg font-semibold text-foreground">
                        Update Order Status
                      </Dialog.Title>
                      <Dialog.Close className="text-muted-foreground hover:text-foreground">
                        <X className="w-4 h-4" />
                      </Dialog.Close>
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-muted-foreground">
                          Select New Status
                        </label>
                        <Select.Root
                          value={newStatus}
                          onValueChange={setNewStatus}
                        >
                          <Select.Trigger className="w-full px-3 py-2.5 bg-background border border-border rounded-lg flex items-center justify-between text-sm focus:ring-1 focus:ring-primary focus:border-primary">
                            <Select.Value placeholder="Current Status..." />
                            <Select.Icon className="text-muted-foreground" />
                          </Select.Trigger>
                          <Select.Portal>
                            <Select.Content className="overflow-hidden bg-card border border-border rounded-lg shadow-lg z-[60]">
                              <Select.Viewport className="p-1">
                                {nextStatuses.map((status) => (
                                  <Select.Item
                                    key={status}
                                    value={status}
                                    className="relative flex items-center px-6 py-2 text-sm text-foreground rounded-sm cursor-pointer select-none hover:bg-primary/10 hover:text-primary focus:bg-primary/10 focus:outline-none"
                                  >
                                    <Select.ItemText>{status}</Select.ItemText>
                                  </Select.Item>
                                ))}
                              </Select.Viewport>
                            </Select.Content>
                          </Select.Portal>
                        </Select.Root>
                      </div>

                      <div className="flex gap-3 pt-4">
                        <Dialog.Close asChild>
                          <Button variant="outline" className="flex-1">
                            Cancel
                          </Button>
                        </Dialog.Close>
                        <Button
                          variant="luxury"
                          className="flex-1"
                          onClick={handleStatusUpdate}
                          disabled={!newStatus || updating}
                        >
                          {updating ? "Saving..." : "Update"}
                        </Button>
                      </div>
                    </div>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>}
              </CodLifecycle>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="min-w-0">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.8fr)_minmax(17rem,1fr)]">
          {/* Left Column (Items) */}
          <div className="min-w-0 space-y-4">
            {/* Order Items */}
            <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/30">
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Order Items{" "}
                  <span className="text-muted-foreground text-sm font-normal">
                    ({order.items.length})
                  </span>
                </h3>
              </div>
              <div className="divide-y divide-border">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-start gap-3 p-4"
                  >
                    <ItemPhoto product={item.product} />
                    <div className="min-w-0 flex-1">

                      <h4 className="font-medium text-foreground text-lg">
                        {item.product.name}
                      </h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        Item ID: {item.id.slice(0, 8)}
                      </p>

                      {/* Size & Color */}
                      {(item.size || item.color) && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {item.size && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-muted text-muted-foreground border border-border">
                              Size: {item.size}
                            </span>
                          )}
                          {item.color && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-muted text-muted-foreground border border-border">
                              Color: {item.color}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="w-full text-right sm:w-auto">
                      <p className="font-medium text-foreground">
                        {formatInvoiceCurrency(item.price)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Qty: {item.quantity}
                      </p>
                      <p className="text-sm font-semibold text-primary mt-1">
                        Total: {formatInvoiceCurrency(item.quantity * item.price)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Financial Summary */}
              <div className="bg-muted/30 p-4 border-t border-border">
                <div className="space-y-2 max-w-sm ml-auto text-sm tabular-nums">
                  {amounts.roundingAdjustment != null && (
                    <div className="flex justify-between gap-3">
                      <span>Rounding</span><span>{formatInvoiceCurrency(amounts.roundingAdjustment)}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <span>Subtotal</span><span>{formatInvoiceCurrency(amounts.subtotal)}</span>
                  </div>
                  {order.deliveryCost > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Delivery Fee</span>
                      <span>{formatInvoiceCurrency(order.deliveryCost)}</span>
                    </div>
                  )}
                  {order.codFee > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>COD Fee</span>
                      <span>{formatInvoiceCurrency(order.codFee)}</span>
                    </div>
                  )}
                  {order.vatAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>VAT</span>
                      <span>{formatInvoiceCurrency(order.vatAmount)}</span>
                    </div>
                  )}
                  {order.discount > 0 && (
                    <div className="flex justify-between text-green-800 dark:text-green-300">
                      <span>Discount</span>
                      <span>- {formatInvoiceCurrency(order.discount)}</span>
                    </div>
                  )}
                  {order.giftCardFee > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Gift Card Fee</span>
                      <span>{formatInvoiceCurrency(order.giftCardFee)}</span>
                    </div>
                  )}
                  <div className="border-t border-border pt-3 mt-3 flex justify-between items-center">
                    <span className="font-cormorant text-xl font-bold text-foreground">
                      Total
                    </span>
                    <span className="text-xl font-bold text-primary">
                      {formatInvoiceCurrency(order.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Details */}
            <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
              <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
                <CreditCard className="w-4 h-4" />
                Payment
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Payment status</span>
                  <StatusBadge status={order.paymentStatus || "Unknown"} />
                </div>

                {process.env.NODE_ENV === "development" && order.paymentMethod === "STRIPE" && (
                  <div className="space-y-2">
                    {order.status === "PENDING" && order.paymentStatus === "PENDING" && (
                      <>
                        <Button variant="outline" disabled={reconciling} onClick={() => reconcile("reconcile-expiry")}>
                          Reconcile expired checkout
                        </Button>
                        <Button variant="outline" disabled={reconciling} onClick={() => reconcile("cancel-stripe")}>
                          Cancel sandbox checkout
                        </Button>
                      </>
                    )}
                    {order.paymentStatus === "PAID" && (
                      <>
                        <label className="block text-sm" htmlFor="refund-amount">Sandbox refund amount (AED)</label>
                        <input id="refund-amount" inputMode="decimal" className="w-full rounded border bg-background p-2"
                          value={refundAmount} onChange={event => setRefundAmount(event.target.value)} />
                        <Button variant="outline" disabled={reconciling || !refundAmount.trim()} onClick={() => reconcile("request-refund")}>
                          Queue sandbox refund
                        </Button>
                      </>
                    )}
                    {(order.paymentStatus === "PAID" || order.paymentStatus === "REFUNDED") && (
                      <Button variant="outline" disabled={reconciling} onClick={() => reconcile("reconcile-refund")}>
                        Reconcile Stripe refunds
                      </Button>
                    )}
                    {refundResult && <p role="status" className="text-sm">{refundResult}</p>}
                  </div>
                )}
                {process.env.NODE_ENV === "development" && order.paymentMethod === "COD" &&
                  order.status === "DELIVERED" && order.paymentStatus === "PENDING" && (
                    <div className="space-y-2">
                      <label className="block text-sm" htmlFor="cod-collected">Cash collected (AED)</label>
                      <input id="cod-collected" inputMode="decimal" className="w-full rounded border bg-background p-2"
                        value={collected} onChange={event => setCollected(event.target.value)} />
                      <label className="block text-sm" htmlFor="cod-courier-reference">Courier reference (optional)</label>
                      <input id="cod-courier-reference" className="w-full rounded border bg-background p-2"
                        maxLength={120} value={courierReference} onChange={event => setCourierReference(event.target.value)} />
                      <Button variant="outline" disabled={reconciling || !collected.trim()} onClick={() => reconcile("record-cod")}>
                        Record cash collection
                      </Button>
                    </div>
                  )}
                {process.env.NODE_ENV === "development" && (
                  <div className="space-y-2">
                    <Button variant="outline" disabled={reconciling} onClick={() => reconcile("inspect")}>Load payment history</Button>
                    {lifecycle && (
                      <ul className="space-y-2 text-sm" aria-label="Payment and collection history">
                        {!lifecycle.paymentAttempts.length && !lifecycle.codCollections.length && <li>No lifecycle records for this order.</li>}
                        {lifecycle.paymentAttempts.map(record => (
                          <li key={record.id}>
                            Checkout: {record.state}
                            <ul className="pl-4">
                              {record.refunds.map(refund => <li key={refund.id}>Refund: AED {(refund.amountMinor / 100).toFixed(2)} · {refund.state}</li>)}
                            </ul>
                          </li>
                        ))}
                        {lifecycle.codCollections.map(record => <li key={record.id}>Cash: AED {(record.amountMinor / 100).toFixed(2)} · {record.state}{record.courierReference ? ` · ${record.courierReference}` : ""}</li>)}
                      </ul>
                    )}
                  </div>
                )}

                <div className="border-t border-border pt-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-6 bg-muted border border-border rounded flex items-center justify-center">
                      <span className="text-[10px] font-bold text-muted-foreground">
                        {order.paymentMethod === "COD" ? "CASH" : "CARD"}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {order.paymentMethod === "COD" ? "Cash on delivery" : order.paymentMethod}
                      </p>
                      {order.cardLast4 && (
                        <p className="text-xs text-muted-foreground">
                          Ending in **** {order.cardLast4}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Special Instructions */}
            {order.specialInstructions && (
              <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
                <h3 className="font-semibold text-foreground flex items-center gap-2 mb-3">
                  <FileText className="w-4 h-4" />
                  Special Instructions
                </h3>
                <p className="text-muted-foreground italic bg-muted/50 p-4 rounded-lg border border-border/50">
                  "{order.specialInstructions}"
                </p>
              </div>
            )}
          </div>

          {/* Right Column (Sidebar) */}
          <div className="min-w-0 space-y-4">
            {/* Customer Details */}
            <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
              <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
                <User className="w-4 h-4" />
                Customer
              </h3>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    <span className="font-bold text-xs">
                      {customerName(order)[0] || "G"}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-foreground">
                      <bdi>{customerName(order) || "Guest customer"}</bdi>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Contact on this order
                    </p>
                  </div>
                </div>
                <div className="border-t border-border pt-4 space-y-3">
                  <div className="flex items-center gap-3 text-sm text-muted-foreground group">
                    <Mail className="w-4 h-4" />
                    <span className="min-w-0">{order.email}</span>
                    <CopyButton text={order.email} label="Email" />
                  </div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground group">
                    <Phone className="w-4 h-4" />
                    <span>{order.phone}</span>
                    <CopyButton text={order.phone} label="Phone" />
                  </div>
                </div>
              </div>
            </div>

            {/* Delivery Details */}
            <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
              <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
                <MapPin className="w-4 h-4" />
                Delivery Address
              </h3>
              <div className="space-y-4 text-sm text-muted-foreground">
                <div className="bg-muted/30 p-3 rounded-lg border border-border/50 relative group">
                  <p className="text-foreground font-medium mb-1">
                    {order.address}
                  </p>
                  <p>
                    {order.city}, {order.emirate}
                  </p>
                  {order.postalCode && <p>{order.postalCode}</p>}
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <CopyButton
                      text={`${order.address}, ${order.city}`}
                      label="Address"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span>Type</span>
                    <span className="font-medium text-foreground">
                      {order.deliveryType}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Date</span>
                    <span className="font-medium text-foreground">
                      {order.deliveryDate
                        ? orderDate(order.deliveryDate)
                        : "N/A"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Time Slot</span>
                    <span className="font-medium text-foreground">
                      {order.deliveryTime || "Anytime"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Gift Card Details */}
            {order.hasGiftCard && (
              <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
                <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
                  <Gift className="w-4 h-4 text-purple-600" />
                  Gift Card Details
                </h3>
                <div className="space-y-4 text-sm">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-muted-foreground text-xs">Size</p>
                      <p className="font-medium">{order.giftCardSize || "A6"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Theme</p>
                      <p className="font-medium">{order.giftCardTheme || "Standard"}</p>
                    </div>
                  </div>

                  <div className="border-t border-border pt-3">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="text-muted-foreground text-xs">From</p>
                        <p className="font-medium">{order.giftSender || "-"}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-muted-foreground text-xs">To</p>
                        <p className="font-medium">{order.giftRecipient || "-"}</p>
                      </div>
                    </div>
                  </div>

                  {order.giftMessage && (
                    <div className="bg-muted/30 p-3 rounded-lg border border-border/50 italic text-muted-foreground">
                      "{order.giftMessage}"
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div >
  );
}
