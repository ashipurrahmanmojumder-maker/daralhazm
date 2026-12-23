"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@apollo/client";
import { Download, ChevronRight, Package, ShoppingCart, Users, Banknote } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/src/components/ui/button";
import Loading from "@/src/components/layout/Loading";
import { DASHBOARD_METRICS } from "@/src/modules/dashboard/oprations";
import { aed, orderReference, orderDate } from "@/src/lib/admin-orders";

interface DashboardMetrics {
  totalRevenue: number;
  averagePaidOrderValue: number | null;
  confirmedRefundAmount: number;
  revenueGrowth: number | null;
  paidOrders: number;
  paidCouponOrders: number;
  totalOrders: number;
  ordersGrowth: number | null;
  activeProducts: number;
  totalCustomers: number;
  pendingOrders: number;
  lowStockItems: number;
  newReviews: number;
  completedToday: number;
  recentOrders: Array<{
    id: string; total: number; status: string; createdAt: string; customer: { name: string };
    items: Array<{ quantity: number; product: { name: string } }>;
  }>;
  topProducts: Array<{ id: string; name: string; sales: number; revenue: number }>;
}

export default function AdminDashboard() {
  const [timeRange, setTimeRange] = useState(7);
  const [exporting, setExporting] = useState(false);
  const { data, loading, error, refetch } = useQuery<{ dashboardMetrics: DashboardMetrics }>(DASHBOARD_METRICS, {
    variables: { timeRange }, fetchPolicy: "no-cache",
  });

  async function exportReport() {
    setExporting(true);
    try {
      const response = await fetch(`/api/dashboard-report?days=${timeRange}`, { cache: "no-store" });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/pdf")) {
        throw new Error("Report unavailable");
      }
      const link = document.createElement("a");
      const url = URL.createObjectURL(await response.blob());
      link.href = url;
      link.download = `dashboard-${timeRange}-days.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Could not download the report. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  if (loading) return <Loading />;
  const metrics = data?.dashboardMetrics;
  if (error || !metrics) return <div role="alert" className="space-y-3 py-10 text-center">
    <p>Could not load the dashboard.</p>
    <Button variant="outline" onClick={() => void refetch().catch(() => undefined)}>Try again</Button>
  </div>;

  const highlights = [
    { label: "Confirmed order value", value: aed(metrics.totalRevenue), icon: Banknote, growth: metrics.revenueGrowth, note: "Before partial refunds" },
    { label: "Orders placed", value: metrics.totalOrders, icon: ShoppingCart, growth: metrics.ordersGrowth, note: "All order statuses" },
    { label: "Active products", value: metrics.activeProducts, icon: Package, note: "Current inventory" },
    { label: "Customer accounts", value: metrics.totalCustomers, icon: Users, note: "Current total, excluding staff" },
  ];
  const details = [
    ["Paid orders", metrics.paidOrders],
    ["Average paid order", metrics.averagePaidOrderValue == null ? "No paid orders" : aed(metrics.averagePaidOrderValue)],
    ["Confirmed refunds", aed(metrics.confirmedRefundAmount)],
    ["Paid orders with coupons", metrics.paidCouponOrders],
    ["Pending orders now", metrics.pendingOrders],
    ["Low stock now", metrics.lowStockItems],
    ["New reviews", metrics.newReviews],
    ["Placed and delivered today", metrics.completedToday],
  ] as const;
  const panel = "min-w-0 rounded-xl border bg-card p-4 shadow-sm sm:p-5";
  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Dashboard overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">Orders placed in the selected period, including today in Dubai.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Reporting period" value={timeRange} disabled={exporting}
            onChange={e => setTimeRange(Number(e.target.value))} className="rounded-md border bg-card px-3 py-2 text-sm">
            {[7, 30, 90].map(days => <option key={days} value={days}>Last {days} days</option>)}
          </select>
          <Button size="sm" variant="outline" disabled={exporting} onClick={exportReport}>
            <Download className="mr-2 h-4 w-4" />{exporting ? "Preparing…" : "Export PDF"}
          </Button>
        </div>
      </header>

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {highlights.map(({ label, value, icon: Icon, growth, note }) => (
          <div key={label} className={panel}>
            <dt className="flex items-center gap-2 text-sm font-medium"><Icon className="h-4 w-4 shrink-0 text-primary" />{label}</dt>
            <dd className="mt-2 break-words text-2xl font-semibold tabular-nums">{value}</dd>
            <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>
            {growth != null && <dd className="mt-2 text-xs font-medium">
              {growth > 0 ? "+" : ""}{growth}% vs previous {timeRange} days
            </dd>}
          </div>
        ))}
      </dl>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-4">
        {details.map(([label, value]) => <div key={label} className="min-w-0 bg-card p-3 sm:p-4">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-1 break-words font-semibold tabular-nums">{value}</dd>
        </div>)}
      </dl>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">Recent orders</h2>
            <Link className="flex items-center text-sm font-medium hover:underline" href="/dashboard/orders">
              View all <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          {!metrics.recentOrders.length && <p className="mt-4 text-sm">No orders in this period.</p>}
          <ul className="mt-2 divide-y text-sm">
            {metrics.recentOrders.map(order => <li key={order.id}>
              <Link href={"/dashboard/orders/" + encodeURIComponent(order.id)}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md py-3 hover:bg-muted">
                <div className="min-w-0 flex-1 basis-36">
                  <p className="truncate font-semibold">{orderReference(order.id)} · <bdi>{order.customer.name}</bdi></p>
                  <p className="truncate text-xs text-muted-foreground">{orderDate(order.createdAt)}
                    {order.items.length > 0 && <> · {order.items[0].quantity} × <bdi>{order.items[0].product.name}</bdi>
                      {order.items.length > 1 && " +" + (order.items.length - 1) + " more"}</>}
                  </p>
                </div>
                <div className="min-w-0 break-words text-right">
                  <p className="font-semibold tabular-nums">{aed(order.total)}</p>
                  <p className="text-xs text-muted-foreground">{order.status}</p>
                </div>
              </Link>
            </li>)}
          </ul>
        </section>
        <section className={panel}>
          <h2 className="text-xl font-semibold">Top products by units sold</h2>
          <p className="mt-1 text-xs text-muted-foreground">Paid orders only. Item values before discounts, fees and tax.</p>
          {!metrics.topProducts.length && <p className="mt-4 text-sm">No paid product sales in this period.</p>}
          <ol className="mt-2 divide-y text-sm">
            {metrics.topProducts.map(product => <li key={product.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0 break-words"><bdi className="font-medium">{product.name}</bdi>
                <p className="text-xs text-muted-foreground">{product.sales} {product.sales === 1 ? "unit" : "units"}</p>
              </div>
              <span className="font-semibold tabular-nums">{aed(product.revenue)}</span>
            </li>)}
          </ol>
        </section>
      </div>
      <nav aria-label="Management shortcuts" className="flex flex-wrap gap-2">
        {[["products/add", "Add product"], ["orders", "Manage orders"], ["sales", "Local sales"], ["customers", "Customers"]].map(([href, text]) =>
          <Button key={href} asChild size="sm" variant="outline"><Link href={"/dashboard/" + href}>{text}</Link></Button>)}
      </nav>
    </div>
  );
}
