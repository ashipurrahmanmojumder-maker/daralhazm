"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import Button from "@/src/components/ui/button";
import { csrfFetch } from "@/src/lib/csrf-fetch";
import { aed, cancellationAllowed, orderReference } from "@/src/lib/admin-orders";
import { toAedMinorUnits } from "@/src/lib/checkout-money";

type History = {
  enabled: boolean;
  legacy: boolean;
  events: Array<{
    requestKey: string; operatorId: string; createdAt: string; before: string; outcome: string;
    restoredUnits: number; reason: string | null; legacyVerified: boolean;
    expectedMinor: number | null; receivedMinor: number | null; courierReference: string | null;
  }>;
};

async function send(body: object) {
  const response = await csrfFetch("/api/admin/cod-lifecycle", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Refresh the order and try again");
  return result;
}

export default function CodLifecycle({ order, children, refresh }: {
  order: { id: string; paymentMethod: string; status: string; paymentStatus: string; totalAmount: number };
  children: ReactNode; refresh: () => Promise<unknown>;
}) {
  const active = order.paymentMethod === "COD" && process.env.NODE_ENV !== "development";
  const [history, setHistory] = useState<History>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [verified, setVerified] = useState(false);
  const [amount, setAmount] = useState("");
  const [correction, setCorrection] = useState("");
  const [reference, setReference] = useState("");
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);

  useEffect(() => {
    if (!active) return;
    let current = true;
    send({ action: "inspect", orderId: order.id }).then(data => {
      if (current) setHistory(data);
    }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [active, order.id, order.status, order.paymentStatus, revision]);

  if (!active || history?.enabled === false) return children;
  if (error) return <Button variant="outline" onClick={() => { setError(false); setRevision(v => v + 1); }}>Retry COD history</Button>;
  if (!history) return <span role="status">Checking COD controls…</span>;
  const pending = order.paymentStatus === "PENDING";
  const next = pending && ({ PENDING: "PROCESSING", PROCESSING: "SHIPPED", SHIPPED: "DELIVERED" } as Record<string, string>)[order.status];
  const minor = /^\d{1,6}(\.\d{1,2})?$/.test(amount) ? toAedMinorUnits(Number(amount)) : null;
  const field = "mt-1 block w-full min-w-0 rounded-md border bg-background px-3 py-2 focus-visible:ring-2 focus-visible:ring-primary";
  const expected = toAedMinorUnits(order.totalAmount);
  const mismatch = minor !== null && expected !== minor;
  const actionLabel = next === "PROCESSING" ? "Start processing" : next === "SHIPPED" ? "Mark as shipped" : "Mark as delivered";

  function resetFields() {
    setReason("");
    setVerified(false);
    setAmount("");
    setReference("");
    setCorrection("");
  }

  async function submit(action: string, message: string) {
    if (busy || !window.confirm(message)) return;
    const body = {
      action, orderId: order.id, expected: order.status, confirmed: true,
      ...(action === "CANCELLED" && { reason, legacyVerified: verified }),
      ...(action === "COLLECT" && { receivedMinor: minor, courierReference: reference.trim(),
        correctionReason: correction.trim() || undefined }),
    };
    const fingerprint = JSON.stringify(body);
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
    setBusy(true);
    try {
      const result = await send({ ...body, requestKey: attempt.current.key });
      if (result.outcome === "DISCREPANCY") toast.warning("Cash discrepancy recorded. Payment remains pending.");
      else toast.success("Recorded " + result.outcome);
      resetFields();
      setRevision(v => v + 1);
      await refresh();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "Check order history before retrying");
    } finally {
      setBusy(false);
    }
  }

  return <Dialog.Root onOpenChange={open => { if (!open) resetFields(); }}>
    <Dialog.Trigger asChild><Button variant="luxury" size="sm">Manage COD</Button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[94vw] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-xl border bg-card text-sm shadow-xl [overflow-wrap:anywhere]">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b bg-card px-4 py-3 sm:px-6">
          <div>
            <Dialog.Title className="text-xl font-semibold">Cash on delivery</Dialog.Title>
            <Dialog.Description className="text-muted-foreground">Order {orderReference(order.id)}</Dialog.Description>
          </div>
          <Dialog.Close asChild><Button size="sm" variant="outline">Close</Button></Dialog.Close>
        </header>
        <div className="space-y-5 p-4 sm:p-6">
          <dl className="grid gap-3 rounded-lg bg-muted/60 p-3 sm:grid-cols-3">
            {[["Order status", order.status], ["Payment status", order.paymentStatus || "Unknown"], ["Order total", aed(order.totalAmount)]].map(([label, value]) =>
              <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}
          </dl>
          {next && <Button className="w-full" disabled={busy} onClick={() => submit(next, "Move order to " + next + "?")}>
            {actionLabel}
          </Button>}
          {pending && ["PENDING", "PROCESSING"].includes(order.status) &&
            <fieldset className="min-w-0 space-y-3 rounded-lg border p-3 sm:p-4" disabled={busy}>
              <legend className="px-1 font-semibold">Cancel order and restore stock</legend>
              {history.legacy ? <div className="space-y-2 rounded-lg border border-amber-500/60 bg-amber-500/10 p-3">
                <p role="note"><strong>No inventory reservations found.</strong> Check the stock history first.
                  If you cannot verify the original deduction, leave this order unchanged.</p>
                <label className="flex items-start gap-2 font-medium">
                  <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={verified} onChange={e => setVerified(e.target.checked)} />
                  I verified that every item was deducted and has not been restored.
                </label>
              </div> : <p>Cancellation returns reserved quantities to stock. Check all items before confirming.</p>}
              <label className="block">Cancellation reason
                <textarea className={field} rows={2} maxLength={240} value={reason} aria-describedby="cancel-help"
                  onChange={e => setReason(e.target.value)} />
              </label>
              <p id="cancel-help" className="text-xs text-muted-foreground">Enter 3–240 characters. Leave out personal details.</p>
              <Button variant="outline" size="sm" className="w-full border-destructive/40 text-destructive"
                disabled={busy || !cancellationAllowed(reason, history.legacy, verified)}
                onClick={() => submit("CANCELLED", "Cancel this order and restore all item quantities?")}>
                Cancel and restore stock
              </Button>
            </fieldset>}
          {pending && order.status === "DELIVERED" && <fieldset className="min-w-0 space-y-3" disabled={busy}>
            <legend className="font-semibold">Delivery receipt</legend>
            {expected === 0 && <p>Enter zero and a delivery reference to settle this order. Any cash received needs review.</p>}
            <label className="block">Cash received (AED)
              <input className={field} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} />
            </label>
            {amount && minor === null && <p role="alert">Enter a valid amount with up to two decimal places.</p>}
            {mismatch && <p role="status" className="rounded-lg bg-amber-500/10 p-3">
              The amount differs from the order total. Recording this discrepancy leaves payment pending.
            </p>}
            <label className="block">Courier receipt or delivery reference
              <input className={field} value={reference} maxLength={120} onChange={e => setReference(e.target.value)} />
            </label>
            <label className="block">Correction reason
              <input className={field} value={correction} maxLength={240} onChange={e => setCorrection(e.target.value)} />
            </label>
            <p className="text-xs text-muted-foreground">Only for a changed amount on an existing reference. Use at least 3 characters and omit personal details.</p>
            <Button className="w-full" disabled={busy || expected === null || minor === null || !reference.trim() || (!!correction.trim() && correction.trim().length < 3)}
              onClick={() => submit("COLLECT",
                minor === 0 && expected === 0 ? "Confirm delivery with no cash due and mark the zero balance settled?" :
                minor === expected ? "Confirm receipt of AED " + amount + " and mark paid?" :
                  "Record AED " + amount + " as a discrepancy and leave payment pending?")}>
              {mismatch ? "Record discrepancy" : correction.trim() ? "Record correction" : expected === 0 ? "Settle zero balance" : "Record cash"}
            </Button>
          </fieldset>}
          <section className="space-y-2 border-t pt-4">
            <h3 className="font-semibold">COD history · latest 100 actions</h3>
            {!history.events.length && <p className="text-muted-foreground">No recorded actions.</p>}
            <ol className="divide-y">{history.events.map(row => <li key={row.requestKey} className="space-y-1 py-3">
              <p className="font-medium">{row.before} → {row.outcome}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(row.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dubai" })} Dubai · Operator {row.operatorId}
              </p>
              {row.reason && row.receivedMinor !== null && <p>Correction · <bdi>{row.reason}</bdi></p>}
              {row.reason && row.receivedMinor === null && <p><bdi>{row.reason}</bdi> · {row.restoredUnits} units restored{row.legacyVerified && " · legacy deduction verified"}</p>}
              {row.receivedMinor !== null && row.expectedMinor !== null &&
                <p>{aed(row.receivedMinor / 100)} received of {aed(row.expectedMinor / 100)} · <bdi>{row.courierReference}</bdi></p>}
            </li>)}</ol>
          </section>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
