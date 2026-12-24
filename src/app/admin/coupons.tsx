"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { formatINR } from "@/lib/money";
import { api, toPaise, useFetch } from "./api";
import { Field, Notice, inputCls } from "./ui";
interface Coupon { id: string; code: string; description: string; type: "PERCENT" | "FLAT"; value: number; minOrderPaise: number; maxDiscountPaise: number | null; usageLimit: number | null; usedCount: number; endsAt: string | null; isActive: boolean }
const describe = (c: Coupon) => (c.type === "PERCENT" ? `${c.value / 100}% off` : `${formatINR(c.value)} off`) + (c.minOrderPaise ? ` over ${formatINR(c.minOrderPaise)}` : "");
export function Coupons() {
  const list = useFetch<{ coupons: Coupon[] }>("/api/admin/coupons");
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [type, setType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [busy, setBusy] = useState(false);
  async function toggle(c: Coupon) {
    const r = await api(`/api/admin/coupons/${c.id}`, { method: "PATCH", body: { isActive: !c.isActive } });
    if (!r.ok) setError(r.error);
    list.reload();
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const opt = (k: string) => (String(f.get(k) ?? "").trim() === "" ? null : Number(f.get(k)));
    const rupees = (k: string) => (String(f.get(k) ?? "").trim() === "" ? null : toPaise(String(f.get(k))));
    setBusy(true);
    setError("");
    setIssues([]);
    const r = await api("/api/admin/coupons", {
      method: "POST",
      body: {
        code: f.get("code"),
        description: f.get("description"),
        type,
        value: type === "PERCENT" ? Math.round(Number(f.get("value")) * 100) : toPaise(String(f.get("value"))),
        minOrderPaise: rupees("min") ?? 0,
        maxDiscountPaise: type === "PERCENT" ? rupees("cap") : null,
        endsAt: f.get("endsAt") ? new Date(String(f.get("endsAt"))).toISOString() : null,
        usageLimit: opt("limit"),
        perCustomerLimit: opt("perCustomer"),
      },
    });
    setBusy(false);
    if (r.ok) {
      form.reset();
      list.reload();
    } else {
      setError(r.error);
      setIssues(Object.entries(r.issues).map(([k, v]) => `${k}: ${v}`));
    }
  }
  return (
    <div className="flex flex-col gap-6">
      {list.error && <Notice tone="bad">{list.error}</Notice>}
      {!list.data && !list.error && <Skeleton className="h-32" />}
      {list.data && (list.data.coupons.length === 0 ? <p className="text-muted">No coupons yet.</p> : (
        <ul className="divide-y divide-line rounded-card border border-line bg-pearl">
          {list.data.coupons.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div><p className="font-bold">{c.code} <span className="font-normal text-muted">· {describe(c)}</span></p><p className="text-muted">{c.description} · used {c.usedCount}{c.usageLimit ? ` of ${c.usageLimit}` : ""}{c.endsAt ? ` · ends ${new Date(c.endsAt).toLocaleDateString("en-IN")}` : ""}</p></div>
              <Button size="sm" variant={c.isActive ? "secondary" : "primary"} onClick={() => toggle(c)}>{c.isActive ? "Turn off" : "Turn on"}</Button>
            </li>
          ))}
        </ul>
      ))}
      <form onSubmit={create} className="flex flex-col gap-3 rounded-card border border-line bg-pearl p-5">
        <h2 className="text-h3">New coupon</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Code (letters, numbers, - _)">{(id) => <input id={id} name="code" required minLength={3} maxLength={32} className={inputCls} />}</Field>
          <Field label="Type">{(id) => <select id={id} value={type} onChange={(e) => setType(e.target.value as "PERCENT" | "FLAT")} className={inputCls}><option value="PERCENT">Percent off</option><option value="FLAT">Flat ₹ off</option></select>}</Field>
          <Field label={type === "PERCENT" ? "Percent (e.g. 10)" : "Amount in ₹"}>{(id) => <input id={id} name="value" inputMode="decimal" required className={inputCls} />}</Field>
          <Field label="Minimum order ₹ (optional)">{(id) => <input id={id} name="min" inputMode="decimal" className={inputCls} />}</Field>
          {type === "PERCENT" && <Field label="Maximum discount ₹ (optional)">{(id) => <input id={id} name="cap" inputMode="decimal" className={inputCls} />}</Field>}
          <Field label="Ends on (optional)">{(id) => <input id={id} name="endsAt" type="date" className={inputCls} />}</Field>
          <Field label="Total uses allowed (optional)">{(id) => <input id={id} name="limit" inputMode="numeric" className={inputCls} />}</Field>
          <Field label="Uses per customer (optional)">{(id) => <input id={id} name="perCustomer" inputMode="numeric" className={inputCls} />}</Field>
        </div>
        <Field label="Description (shown to staff)">{(id) => <input id={id} name="description" required maxLength={200} className={inputCls} />}</Field>
        {error && <Notice tone="bad">{error}</Notice>}
        {issues.length > 0 && <ul className="text-sm text-cherry">{issues.map((i) => <li key={i}>{i}</li>)}</ul>}
        <div><Button type="submit" loading={busy}>Create coupon</Button></div>
      </form>
    </div>
  );
}
