"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import Button from "@/src/components/ui/button";
import { csrfFetch } from "@/src/lib/csrf-fetch";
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
  const field = "block w-full rounded border bg-background p-2";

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
      setRevision(v => v + 1);
      await refresh();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : "Check order history before retrying");
    } finally {
      setBusy(false);
    }
  }

  return <Dialog.Root>
    <Dialog.Trigger asChild><Button variant="luxury" size="sm">Manage COD</Button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[94vw] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-lg bg-background p-6">
        <Dialog.Title className="text-lg font-semibold">Cash on delivery</Dialog.Title>
        <Dialog.Description>{order.status} · {order.paymentStatus} · AED {order.totalAmount.toFixed(2)}</Dialog.Description>
        {next && <Button disabled={busy} onClick={() => submit(next, "Move order to " + next + "?")}>Move to {next}</Button>}
        {pending && ["PENDING", "PROCESSING"].includes(order.status) && <fieldset className="space-y-2" disabled={busy}>
          <label>Cancellation reason (omit personal details)
            <input className={field} maxLength={240} value={reason} onChange={e => setReason(e.target.value)} />
          </label>
          {history.legacy && <label className="block"><input type="checkbox" checked={verified}
            onChange={e => setVerified(e.target.checked)} /> No reservations found. I verified every item was deducted and has not been restored.</label>}
          <Button variant="outline" disabled={reason.trim().length < 3 || (history.legacy && !verified)}
            onClick={() => submit("CANCELLED", "Cancel this order and restore all item quantities?")}>Cancel and restore stock</Button>
        </fieldset>}
        {pending && order.status === "DELIVERED" && <fieldset className="space-y-2" disabled={busy}>
          <label>Cash received (AED)<input className={field} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
          {order.totalAmount === 0 && <p>Confirm zero cash with a delivery reference. Any cash received needs review.</p>}
          <label>Courier receipt or delivery reference<input className={field} value={reference} maxLength={120} onChange={e => setReference(e.target.value)} /></label>
          <label>Correction reason (only when changing the amount for a previous reference)
            <input className={field} value={correction} maxLength={240} onChange={e => setCorrection(e.target.value)} />
          </label>
          <Button disabled={minor === null || !reference.trim() || (!!correction.trim() && correction.trim().length < 3)}
            onClick={() => submit("COLLECT",
            minor === 0 && order.totalAmount === 0 ? "Confirm delivery with no cash due and mark the zero balance settled?" :
            minor === toAedMinorUnits(order.totalAmount) ? "Confirm receipt of AED " + amount + " and mark paid?" :
              "Record AED " + amount + " as a discrepancy and leave payment pending?")}>{correction.trim() ? "Record correction" : order.totalAmount === 0 ? "Record delivery balance" : "Record cash"}</Button>
        </fieldset>}
        <h3 className="font-semibold">Latest COD actions (up to 100)</h3>
        {!history.events.length && <p>No recorded actions.</p>}
        <ol className="space-y-2 break-words text-sm">{history.events.map(row => <li key={row.requestKey}>
          {new Date(row.createdAt).toLocaleString()} · {row.operatorId} · {row.before} → {row.outcome}
          {row.reason && row.receivedMinor !== null && <p>Correction: {row.reason}</p>}
          {row.reason && row.receivedMinor === null && <p>{row.reason} · {row.restoredUnits} units restored{row.legacyVerified && " · legacy deduction verified"}</p>}
          {row.receivedMinor !== null && row.expectedMinor !== null && <p>AED {(row.receivedMinor / 100).toFixed(2)} received of {(row.expectedMinor / 100).toFixed(2)} · {row.courierReference}</p>}
        </li>)}</ol>
        <Dialog.Close asChild><Button variant="outline">Close</Button></Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
