"use client";

import { useState, useEffect } from "react";
import { gql, useQuery } from "@apollo/client";
import Link from "next/link";
import { Button } from "../../../../components/ui/button";
import {
  Package,
  Truck,
  CheckCircle,
  Clock,
  XCircle,
  RefreshCw,
  Search,
  AlertCircle,
} from "lucide-react";
import { aed, customerName, orderDate, orderPageSize, orderReference } from "@/src/lib/admin-orders";

// --- GraphQL Queries ---
const ORDER_STATS = gql`
  query getOrderStats {
    orderStats {
      totalOrders
      pending
      processing
      delivered
      shipped
      cancelled
    }
  }
`;

const GET_ORDERS = gql`
  query AdminOrders($page: Int!, $search: String!, $status: OrderStatus) {
    adminOrderPage(page: $page, search: $search, status: $status) {
      total
      rows {
        id firstName lastName totalAmount paymentMethod paymentStatus status createdAt deliveryDate
      }
    }
  }
`;

// --- Types ---
interface Order {
  id: string;
  firstName: string;
  lastName: string;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string | null;
  status: string;
  createdAt: string;
  deliveryDate: string | null;
}

// --- Components ---

// 1. Status Badge Component for consistent styling
const StatusBadge = ({ status }: { status: string }) => {
  const styles = {
    PENDING: {
      color: "text-orange-800 dark:text-orange-400",
      bg: "bg-orange-500/10",
      icon: Clock,
    },
    PROCESSING: {
      color: "text-blue-800 dark:text-blue-400",
      bg: "bg-blue-500/10",
      icon: Package,
    },
    SHIPPED: {
      color: "text-purple-800 dark:text-purple-400",
      bg: "bg-purple-500/10",
      icon: Truck,
    },
    DELIVERED: {
      color: "text-green-800 dark:text-green-400",
      bg: "bg-green-500/10",
      icon: CheckCircle,
    },
    CANCELLED: {
      color: "text-destructive",
      bg: "bg-destructive/10",
      icon: XCircle,
    },
    DEFAULT: {
      color: "text-muted-foreground",
      bg: "bg-muted",
      icon: AlertCircle,
    },
  };

  const config = styles[status as keyof typeof styles] || styles.DEFAULT;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-transparent ${config.bg} ${config.color}`}
    >
      <Icon className="w-3.5 h-3.5" />
      {status}
    </span>
  );
};

const statuses = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];
const statusName = (status: string) => status[0] + status.slice(1).toLowerCase();

export default function OrdersPage() {
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearch(term.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [term]);

  const options = { notifyOnNetworkStatusChange: true, fetchPolicy: "no-cache" as const };
  const stats = useQuery<{ orderStats: Record<string, number> }>(ORDER_STATS, options);
  const orders = useQuery<{ adminOrderPage: { total: number; rows: Order[] } }>(GET_ORDERS, {
    ...options, variables: { page, search, status: status || null },
  });
  const result = orders.data?.adminOrderPage;
  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / orderPageSize));
  useEffect(() => {
    if (!orders.loading && result && page > pages) setPage(pages);
  }, [orders.loading, result, page, pages]);
  const loading = orders.loading || search !== term.trim();
  const counts = stats.data?.orderStats;
  const first = (page - 1) * orderPageSize;
  const reset = () => { setTerm(""); setSearch(""); setStatus(""); setPage(1); };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Order management</h1>
          <p className="mt-1 text-sm text-muted-foreground">All orders · dates shown in Dubai time</p>
        </div>
        <Button variant="outline" size="sm" disabled={loading || stats.loading}
          onClick={() => void Promise.allSettled([orders.refetch(), stats.refetch()])}>
          <RefreshCw className="mr-2 h-4 w-4" /> Refresh
        </Button>
      </header>
      {stats.error ? <p role="alert">Could not load order counts. Please refresh.</p> :
        <div role="group" aria-label="Filter by order status" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {["", ...statuses].map(value => (
            <button key={value} type="button" aria-pressed={value === status}
              onClick={() => { setStatus(value); setPage(1); }}
              className="rounded-xl border bg-card p-3 text-left shadow-sm hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary/5">
              <span className="text-xs font-medium">{value ? statusName(value) : "All orders"}</span>
              <span className="mt-1 block text-xl font-semibold tabular-nums">{counts?.[value ? value.toLowerCase() : "totalOrders"] ?? "—"}</span>
            </button>
          ))}
        </div>}

      <section className="rounded-xl border bg-card shadow-sm" aria-label="Orders">
        <div className="flex flex-wrap items-center gap-3 border-b p-3 sm:p-4">
          <label className="relative min-w-0 flex-1 basis-64">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <input type="search" maxLength={120} aria-label="Search by order ID or customer name"
              placeholder="Order ID or customer name" className="h-10 w-full rounded-lg border bg-background pl-9 pr-2 text-sm"
              value={term} onChange={e => setTerm(e.target.value)} />
          </label>
          <select className="h-10 rounded-lg border bg-background px-3 text-sm" aria-label="Order status"
            value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {statuses.map(value => <option key={value} value={value}>{statusName(value)}</option>)}
          </select>
          {(term || status) && <button type="button" className="text-sm underline" onClick={reset}>Clear filters</button>}
        </div>
        {loading ? <p className="p-6" role="status">Loading orders…</p> :
          orders.error || !result ? <p className="p-6" role="alert">Could not load orders. Please refresh.</p> :
          !result.rows.length ? <p className="p-6" role="status">{term || status ? "No orders match these filters." : "No orders yet."}</p> :
          <>
            <ul className="divide-y">
              {result.rows.map(order =>
                <li key={order.id}>
                  <Link href={"/dashboard/orders/" + encodeURIComponent(order.id)}
                    className="grid grid-cols-2 items-start gap-4 p-4 text-sm hover:bg-muted/50 focus-visible:ring-2 md:grid-cols-4 xl:grid-cols-[1.2fr_1fr_1fr_1fr_1fr_auto] xl:items-center">
                    <div className="col-span-2 min-w-0 break-words md:col-span-1">
                      <p className="font-semibold text-primary">{orderReference(order.id)}</p>
                      <bdi>{customerName(order) || "Guest customer"}</bdi>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Order status</p><StatusBadge status={order.status} />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Payment · {order.paymentMethod}</p>
                      <p className="mt-1 font-medium">{order.paymentStatus || "Unknown"}</p>
                    </div>
                    <div className="break-words">
                      <p className="text-xs text-muted-foreground">Order total</p>
                      <p className="mt-1 font-semibold tabular-nums">{aed(order.totalAmount)}</p>
                    </div>
                    <div className="col-span-2 text-xs md:col-span-3 xl:col-span-1">
                      <p>Placed {orderDate(order.createdAt)}</p>
                      <p className="mt-1 text-muted-foreground">{order.deliveryDate ? "Delivery " + orderDate(order.deliveryDate) : "Delivery not scheduled"}</p>
                    </div>
                    <span className="font-medium underline">View order<span className="sr-only"> {orderReference(order.id)}</span></span>
                  </Link>
                </li>)}
            </ul>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t p-3 text-sm">
              <p role="status">{first + 1}–{first + result.rows.length} of {result.total} orders</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </footer>
          </>}
      </section>
    </div>
  );
}
