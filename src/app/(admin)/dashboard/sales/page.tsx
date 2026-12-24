"use client";

import { localSalePreview } from "@/src/lib/checkout-money";

import { useEffect, useState, useRef, useMemo } from "react";
import { gql, useMutation, useQuery } from "@apollo/client";
import { toast } from "sonner";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  Receipt,
  ShoppingBag,
  X,
  Gift,
  RotateCcw,
  Loader2,
} from "lucide-react";

import Loading from "@/src/components/layout/Loading";
import AdminProductImage from "@/src/components/admin/AdminProductImage";
import { CREATE_SALE } from "@/src/modules/sales/oprations";

const SALE_PRODUCTS = gql`
  query SaleProducts {
    products: adminProducts { id name price sku status quantity featuredImage images { url } }
  }
`;

// --- Types ---
type Product = {
  id: string;
  name: string;
  price: number;
  status: "active" | "draft" | "archived";
  quantity: number;
  featuredImage: number;
  sku?: string;
  images?: { url: string }[];
};

type CartItem = Product & { qty: number };

// --- Helper: Currency Formatter ---
const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
  }).format(amount);
};

export default function POSPage() {
  // --- State ---
  const [visible, setVisible] = useState<number>(20);
  const [search, setSearch] = useState<string>("");
  const [cart, setCart] = useState<CartItem[]>([]);

  // Financial State
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card">("cash");
  const [paidAmount, setPaidAmount] = useState<string>("");
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [isGift, setIsGift] = useState<boolean>(false);

  // Data Fetching
  const { data, loading: productsLoading, error: productError, refetch } = useQuery(SALE_PRODUCTS, {
    fetchPolicy: "no-cache",
  });

  const [createSale, { loading: creatingSale }] = useMutation(CREATE_SALE);

  const products: Product[] = useMemo(() => (data?.products ?? []).filter(
    (product: Product) => product.status === "active"
  ), [data?.products]);
  const catalog = useMemo(() => new Map(products.map(product => [product.id, product])), [products]);
  const available = (item: CartItem) => {
    const current = catalog.get(item.id);
    return current && current.price === item.price ? current.quantity : 0;
  };
  const needsReview = cart.some(item => item.qty > available(item));

  const filtered = useMemo(() => {
    const lower = search.trim().toLowerCase();
    return products.filter(p => p.name.toLowerCase().includes(lower) || p.sku?.toLowerCase().includes(lower));
  }, [products, search]);

  // Infinite Scroll Observer
  const loaderRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisible((prev) => prev + 20);
        }
      },
      { threshold: 1 }
    );
    if (loaderRef.current) observer.observe(loaderRef.current);
    return () => observer.disconnect();
  }, [filtered]);

  // --- Logic ---
  const handleSearch = (text: string) => {
    setSearch(text);
    setVisible(20);
  };

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const exist = prev.find((i) => i.id === p.id);
      if (creatingSale || !(p.quantity > 0) || (exist && exist.qty >= available(exist))) return prev;
      if (exist) {
        return prev.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...p, qty: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id && (delta < 0 || item.qty < available(item))) {
          return { ...item, qty: Math.max(1, item.qty + delta) };
        }
        return item;
      })
    );
  };

  const removeItem = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const clearCart = () => {
    if (confirm("Are you sure you want to clear the cart?")) {
      setCart([]);
      setPaidAmount("");
      setDiscountPercent(0);
    }
  };

  // --- Calculations ---
  const totals = useMemo(() => localSalePreview(cart, discountPercent, paymentMethod === "cash" ? paidAmount : null),
    [cart, discountPercent, paidAmount, paymentMethod]);
  const { subTotal, discountAmount, taxAmount, grandTotal, changeDue } = totals ??
    { subTotal: 0, discountAmount: 0, taxAmount: 0, grandTotal: 0, changeDue: 0 };

  const visibleProducts = filtered.slice(0, visible);
  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const handleCreateOrder = async () => {
    if (!totals?.canSubmit || creatingSale || needsReview) return;

    try {
      const { data: saleData } = await createSale({
        variables: {
          subtotal: Number(subTotal.toFixed(2)),
          grandTotal: Number(grandTotal.toFixed(2)),
          vat: Number(taxAmount.toFixed(2)),
          discount: Number(discountAmount.toFixed(2)),
          paymentMethod: paymentMethod === "cash" ? "CASH" : "ONLINE",
          giftCard: isGift,
          CashRecived: paymentMethod === "cash" ? Number(paidAmount) : null,
          items: cart.map((i) => ({
            productId: i.id,
            quantity: i.qty,
          })),
        },
      });

      const newSaleId = saleData?.createSale?.id;

      if (newSaleId) {
        toast.success("Order processed successfully");
        // Open Invoice
        window.open(`/dashboard/sales/invoice/${encodeURIComponent(newSaleId)}`, "_blank", "noopener,noreferrer");

        // Reset State
        setCart([]);
        setPaidAmount("");
        setDiscountPercent(0);
        setIsGift(false);
        void refetch().catch(() => toast.error("Refresh the catalog before the next sale."));
      }
    } catch (error) {
      const rejected = error && typeof error === "object" && "graphQLErrors" in error &&
        Array.isArray(error.graphQLErrors) && error.graphQLErrors.some(e => e.extensions?.code === "BAD_USER_INPUT");
      if (rejected) {
        toast.error("Sale rejected. Check quantities, prices and payment before submitting again.");
      } else {
        toast.error("Could not confirm the sale. Check the sales history before retrying.");
      }
      void refetch().catch(() => toast.error("Refresh the catalog before the next sale."));
    }
  };

  if (productsLoading) return <Loading />;
  if (productError) return <p role="alert">Could not load products. Refresh before starting a sale.</p>;

  return (
    <div className="grid min-w-0 gap-4 text-foreground lg:h-full lg:min-h-[42rem] lg:grid-cols-[minmax(0,1fr)_minmax(21rem,32%)]">
      {/* --- LEFT COLUMN: PRODUCT CATALOG --- */}
      <div className="flex min-h-0 min-w-0 flex-col rounded-xl border bg-card">
        {/* Header / Search */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b p-4">
          <div>
            <h1 className="text-2xl font-bold text-primary font-cormorant">
              Sales Terminal
            </h1>
            <p className="text-xs text-muted-foreground">
              Select products to add to cart
            </p>
          </div>

          <div className="relative min-w-0 flex-1 basis-52">
            <Search
              className="absolute top-1/2 -translate-y-1/2 left-3 text-muted-foreground group-focus-within:text-primary transition-colors"
              size={18}
            />
            <input
              aria-label="Search products by name or SKU"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search by name, SKU..."
              className="w-full h-10 pl-10 pr-10 rounded-xl border border-input bg-background text-sm focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all placeholder:text-muted-foreground"
            />
            {search && (
              <button
                aria-label="Clear product search" onClick={() => handleSearch("")}
                className="absolute top-1/2 -translate-y-1/2 right-3 text-muted-foreground hover:text-foreground"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </header>

        {/* Product Grid */}
        <section aria-label="Products" className="max-h-[50dvh] flex-1 overflow-y-auto p-3 lg:max-h-none">
          {visibleProducts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
              <Search size={64} className="mb-4 opacity-20" />
              <p className="text-lg font-medium">No products found</p>
              <p className="text-sm">Try adjusting your search query</p>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3">
              {visibleProducts.map((p) => {
                const line = cart.find(item => item.id === p.id);
                const remaining = line ? available(line) - line.qty : p.quantity;
                const canAdd = remaining > 0;
                return (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    disabled={creatingSale || !canAdd}
                    className="group disabled:cursor-not-allowed disabled:opacity-70 relative flex flex-col bg-card border border-border rounded-xl overflow-hidden hover:border-primary/50 hover:shadow-lg transition-all duration-200 text-left"
                  >
                    <div className="relative w-full aspect-square bg-muted">
                      <AdminProductImage product={p} size={180} />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                    </div>

                    <div className="p-3 flex flex-col flex-1 w-full">
                      <h3 className="font-semibold text-card-foreground text-sm line-clamp-2 leading-tight mb-2 h-10">
                        {p.name}
                      </h3>
                      <p className={canAdd ? "mb-2 text-xs text-muted-foreground" : "mb-2 text-xs font-semibold text-destructive"}>
                        {p.quantity <= 0 ? "Out of stock" : canAdd ? remaining + " available" : "Stock limit reached"}
                      </p>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-1 text-sm">
                        <span className="font-bold text-primary">
                          {formatCurrency(p.price)}
                        </span>
                        {canAdd && (
                          <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                            <Plus size={14} />
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Loader Trigger */}
          {visible < filtered.length && (
            <div ref={loaderRef} className="py-8 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          )}
        </section>
      </div>

      {/* --- RIGHT COLUMN: CART --- */}
      <aside className="flex min-h-0 min-w-0 flex-col rounded-xl border bg-card shadow-sm">
        {/* Cart Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="text-primary" size={20} />
            <h2 className="font-bold text-lg text-card-foreground">
              Current Order
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="bg-primary/10 text-primary text-xs font-bold px-2 py-1 rounded-md">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
            {cart.length > 0 && (
              <button
                onClick={clearCart} disabled={creatingSale}
                className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                title="Clear Cart"
              >
                <RotateCcw size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Cart Items List */}
        <div className="min-h-28 space-y-3 overflow-y-auto bg-muted/5 p-3 lg:flex-1">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-4">
              <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
                <Receipt size={32} className="opacity-50" />
              </div>
              <p className="text-sm font-medium">Order is empty</p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.id}
                className="flex gap-3 p-3 rounded-xl bg-card border border-border hover:border-primary/30 transition-all group"
              >
                {/* Thumbnail */}
                <div className="relative w-14 h-14 rounded-md overflow-hidden shrink-0 border border-border bg-muted">
                  <AdminProductImage product={item} size={56} />
                </div>

                {/* Info & Controls */}
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <p
                      className="font-semibold text-sm text-card-foreground truncate w-full"
                      title={item.name}
                    >
                      {item.name}
                    </p>
                    <button
                      disabled={creatingSale}
                      aria-label={`Remove ${item.name}`} onClick={() => removeItem(item.id)}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {item.qty > available(item) && (
                    <p role="alert" className="text-xs text-destructive">
                      {available(item) > 0 ? "Only " + available(item) + " available. Reduce the quantity."
                        : "Price changed or unavailable. Remove this item and check the catalog."}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 bg-muted/50 rounded-lg border border-border p-0.5">
                      <button
                        disabled={creatingSale}
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() =>
                          item.qty > 1
                            ? updateQty(item.id, -1)
                            : removeItem(item.id)
                        }
                        className="p-1 hover:bg-background rounded-md text-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="text-xs font-bold w-6 text-center tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        disabled={creatingSale || item.qty >= available(item)}
                        aria-label={`Increase quantity of ${item.name}`} onClick={() => updateQty(item.id, 1)}
                        className="p-1 hover:bg-background rounded-md text-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <p className="font-bold text-sm text-foreground tabular-nums">
                      {formatCurrency(item.price * item.qty)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer: Totals & Payment */}
        <div className="shrink-0 space-y-3 border-t p-3 sm:p-4">
          {/* Totals */}
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="text-foreground">
                {totals ? formatCurrency(subTotal) : "—"}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 text-muted-foreground">
              <span className="flex items-center gap-2">
                Discount
                <span className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100" step="0.01" aria-label="Discount percentage"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                    className="w-24 pr-4 text-center border border-input rounded bg-background text-xs py-0.5 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="absolute right-1 top-0.5 text-[10px]">
                    %
                  </span>
                </span>
              </span>
              <span className="text-destructive font-medium">
                - {totals ? formatCurrency(discountAmount) : "—"}
              </span>
            </div>

            <div className="flex justify-between text-muted-foreground">
              <span>VAT (5%)</span>
              <span className="text-foreground">
                {totals ? formatCurrency(taxAmount) : "—"}
              </span>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-border">
              <span className="text-lg font-bold text-card-foreground">
                Total
              </span>
              <span className="text-2xl font-extrabold text-primary">
                {totals ? formatCurrency(grandTotal) : "—"}
              </span>
            </div>
          </div>

          {/* Extras: Gift Card */}
          <div className="flex items-center gap-2 py-2">
            <input
              type="checkbox"
              id="gift-card-toggle"
              checked={isGift}
              onChange={(e) => setIsGift(e.target.checked)}
              className="w-4 h-4 rounded border-input text-primary focus:ring-primary"
            />
            <label
              htmlFor="gift-card-toggle"
              className="text-sm font-medium text-muted-foreground cursor-pointer select-none flex items-center gap-2 hover:text-foreground transition-colors"
            >
              <Gift size={14} /> Include Gift Card
            </label>
          </div>

          {/* Payment Method Switch */}
          <div className="grid grid-cols-2 gap-2 bg-muted/50 p-1 rounded-lg border border-border">
            <button
              onClick={() => setPaymentMethod("cash")}
              className={`flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-all ${paymentMethod === "cash"
                ? "bg-background text-primary shadow-sm border border-border"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <Banknote size={16} /> Cash
            </button>
            <button
              onClick={() => setPaymentMethod("card")}
              className={`flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-all ${paymentMethod === "card"
                ? "bg-background text-primary shadow-sm border border-border"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <CreditCard size={16} /> Card
            </button>
          </div>

          {/* Cash Input Logic */}
          {paymentMethod === "cash" && (
            <div className="bg-muted/30 p-3 rounded-lg border border-border animate-in fade-in slide-in-from-top-2">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm">
                  AED
                </span>
                <input
                  type="number"
                  min="0" step="0.01" aria-label="Cash received in AED"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-12 pr-4 py-2.5 rounded-md border border-input bg-background text-lg font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>

              <div className="flex justify-between items-center mt-2 text-sm px-1">
                <span className="text-muted-foreground">{changeDue < 0 ? "Balance due" : "Change due"}</span>
                <span
                  className={`font-bold text-base tabular-nums ${changeDue < 0 ? "text-destructive" : "text-green-600"
                    }`}
                >
                  {totals ? formatCurrency(Math.abs(changeDue)) : "—"}
                </span>
              </div>
            </div>
          )}

          {!totals && <p role="alert" className="text-sm text-destructive">Check cart prices and enter a discount from 0 to 100 with up to two decimal places.</p>}
          {totals && paymentMethod === "cash" && paidAmount && !totals.canSubmit && changeDue >= 0 &&
            <p role="alert" className="text-sm text-destructive">Enter valid cash received in AED.</p>}
          {/* Action Button */}
          <button
            onClick={handleCreateOrder}
            disabled={creatingSale || needsReview || !totals?.canSubmit}
            className="w-full bg-primary text-primary-foreground py-3.5 rounded-xl text-lg font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            {creatingSale ? (
              <Loader2 className="animate-spin" size={20} />
            ) : (
              <Receipt size={20} />
            )}
            {creatingSale ? "Processing..." : "Complete Order"}
          </button>
        </div>
      </aside>
    </div>
  );
}
