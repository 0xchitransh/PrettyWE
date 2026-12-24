"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { formatINR } from "@/lib/money";
import { api, useFetch } from "./api";
import { Field, Notice, inputCls, label } from "./ui";
const STATUSES = ["", "confirmed", "packed", "shipped", "delivered", "cancelled", "return_requested", "returned", "refunded", "pending_payment", "payment_failed"];
/** Mirrors the staff moves in src/server/services/admin.ts; the server enforces them. */
const NEXT: Record<string, string[]> = {
  confirmed: ["packed", "cancelled"], packed: ["shipped", "cancelled"], shipped: ["delivered"], delivered: [],
  return_requested: ["returned", "delivered"], returned: ["refunded"], cancelled: ["refunded"],
};
const VERB: Record<string, string> = { packed: "Mark packed", shipped: "Mark shipped", delivered: "Mark delivered", cancelled: "Cancel & refund", returned: "Mark returned (restock)", refunded: "Refund payment" };
interface Row { id: string; number: string; status: string; fullName: string; email: string; totalPaise: number; itemCount: number; createdAt: string }
interface Detail {
  id: string; number: string; status: string; fullName: string; email: string; phone: string; shippingAddress: Record<string, string>;
  subtotalPaise: number; discountPaise: number; shippingPaise: number; totalPaise: number; couponCode: string | null; carrier: string | null; trackingNumber: string | null;
  items: { sku: string; productName: string; variantLabel: string; quantity: number; lineTotalPaise: number }[];
  payments: { providerPaymentId: string | null; status: string; amountPaise: number; method: string | null }[];
  events: { from: string | null; to: string; actor: string; note: string | null; at: string }[];
}
export function Orders() {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const params = new URLSearchParams({ ...(status ? { status } : {}), ...(q.trim() ? { q: q.trim() } : {}), page: String(page) });
  const list = useFetch<{ total: number; pageSize: number; orders: Row[] }>(`/api/admin/orders?${params}`);
  if (open) return <OrderDetail id={open} onBack={() => { setOpen(null); list.reload(); }} />;
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Status" className="w-48">{(id) => <select id={id} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={inputCls}>{STATUSES.map((s) => <option key={s} value={s}>{s ? label(s) : "All paid orders"}</option>)}</select>}</Field>
        <Field label="Search (order no., name, email, phone)" className="min-w-64 flex-1">{(id) => <input id={id} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className={inputCls} />}</Field>
      </div>
      {list.error && <Notice tone="bad">{list.error}</Notice>}
      {!list.data && !list.error && <Skeleton className="h-48" />}
      {list.data && (list.data.orders.length === 0 ? <p className="text-muted">No orders match.</p> : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-blush-soft text-xs uppercase tracking-wider"><tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th><th className="p-3">Placed</th></tr></thead>
            <tbody className="divide-y divide-line bg-pearl">
              {list.data.orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-3"><button type="button" onClick={() => setOpen(o.id)} className="min-h-11 font-bold text-berry underline">{o.number}</button></td>
                  <td className="p-3">{o.fullName}<br /><span className="text-muted">{o.email}</span></td>
                  <td className="p-3 capitalize">{label(o.status)}</td>
                  <td className="p-3 text-right">{formatINR(o.totalPaise)}<br /><span className="text-muted">{o.itemCount} item(s)</span></td>
                  <td className="p-3">{new Date(o.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <div className="flex items-center gap-3 text-sm">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <span>Page {page} of {pages}</span>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}
function OrderDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data, error, reload } = useFetch<{ order: Detail }>(`/api/admin/orders/${id}`);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");
  const [note, setNote] = useState("");
  async function move(to: string) {
    if ((to === "cancelled" || to === "refunded") && !window.confirm(to === "refunded" ? "Refund the customer's payment now? This can't be undone." : "Cancel this order and refund the payment?")) return;
    setBusy(true);
    setMsg(null);
    const r = await api<{ status: string; refund?: string }>(`/api/admin/orders/${id}/status`, { method: "POST", body: { to, note: note || undefined, ...(to === "shipped" ? { carrier, trackingNumber: tracking } : {}) } });
    setBusy(false);
    if (r.ok) {
      setMsg({ tone: r.data.refund === "failed" ? "bad" : "ok", text: r.data.refund === "failed" ? "Order cancelled, but the refund didn't go through. Use “Refund payment” to retry." : `Order is now ${label(r.data.status)}.` });
      setNote("");
      reload();
    } else setMsg({ tone: "bad", text: r.error });
  }
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <Skeleton className="h-64" />;
  const o = data.order;
  const a = o.shippingAddress;
  return (
    <div className="flex flex-col gap-5">
      <div><Button size="sm" variant="secondary" onClick={onBack}>← All orders</Button></div>
      <div className="rounded-card border border-line bg-pearl p-5">
        <h2 className="text-h3">{o.number} <span className="text-base font-normal capitalize text-muted">· {label(o.status)}</span></h2>
        <p className="mt-1 text-sm">{o.fullName} · {o.email} · {o.phone}</p>
        <address className="mt-2 text-sm not-italic">{a.line1}{a.line2 ? `, ${a.line2}` : ""}{a.landmark ? ` (${a.landmark})` : ""}, {a.city}, {a.state} {a.pincode}</address>
        {o.trackingNumber && <p className="mt-2 text-sm">Courier {o.carrier} · tracking {o.trackingNumber}</p>}
      </div>
      <div className="rounded-card border border-line bg-pearl p-5 text-sm">
        <ul className="divide-y divide-line">{o.items.map((i) => <li key={i.sku} className="flex justify-between gap-3 py-2"><span>{i.productName} ({i.variantLabel}) × {i.quantity} <span className="text-muted">{i.sku}</span></span><span>{formatINR(i.lineTotalPaise)}</span></li>)}</ul>
        <dl className="mt-3 space-y-1">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(o.subtotalPaise)}</dd></div>
          {o.discountPaise > 0 && <div className="flex justify-between"><dt>Discount {o.couponCode}</dt><dd>−{formatINR(o.discountPaise)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{formatINR(o.shippingPaise)}</dd></div>
          <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatINR(o.totalPaise)}</dd></div>
        </dl>
        <p className="mt-3 text-muted">Payments: {o.payments.map((p) => `${p.status}${p.method ? ` (${p.method})` : ""} ${formatINR(p.amountPaise)}`).join("; ") || "none"}</p>
      </div>
      {(NEXT[o.status] ?? []).length > 0 && (
        <div className="flex flex-col gap-3 rounded-card border border-line bg-pearl p-5">
          <h3 className="font-bold">Update this order</h3>
          {NEXT[o.status]!.includes("shipped") && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Courier">{(fid) => <input id={fid} value={carrier} onChange={(e) => setCarrier(e.target.value)} className={inputCls} maxLength={60} />}</Field>
              <Field label="Tracking number">{(fid) => <input id={fid} value={tracking} onChange={(e) => setTracking(e.target.value)} className={inputCls} maxLength={60} />}</Field>
            </div>
          )}
          <Field label="Note (optional, kept in the order history)">{(fid) => <input id={fid} value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} maxLength={500} />}</Field>
          <div className="flex flex-wrap gap-3">
            {NEXT[o.status]!.map((to) => <Button key={to} size="sm" variant={to === "cancelled" || to === "refunded" ? "secondary" : "primary"} loading={busy} onClick={() => move(to)}>{VERB[to] ?? to}</Button>)}
          </div>
        </div>
      )}
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <section className="rounded-card border border-line bg-pearl p-5 text-sm" aria-label="History">
        <h3 className="font-bold">History</h3>
        <ol className="mt-2 space-y-1">{o.events.map((e, i) => <li key={i}>{new Date(e.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · <strong className="capitalize">{label(e.to)}</strong> · {e.actor.toLowerCase()}{e.note ? ` · ${e.note}` : ""}</li>)}</ol>
      </section>
    </div>
  );
}
