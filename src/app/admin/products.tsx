"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { api, fromPaise, toPaise, useFetch } from "./api";
import { Field, Notice, inputCls } from "./ui";
interface Variant { sku: string; size: string | null; colourName: string; pricePaise: number; mrpPaise: number; stockOnHand: number; stockReserved: number; isActive: boolean }
interface Product { slug: string; name: string; status: string; isDemo: boolean; variants: Variant[] }
export function Products() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const list = useFetch<{ total: number; pageSize: number; products: Product[] }>(`/api/admin/products?${new URLSearchParams({ ...(q.trim() ? { q: q.trim() } : {}), page: String(page) })}`);
  if (creating) return <NewProduct onDone={() => { setCreating(false); list.reload(); }} />;
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search name, slug or SKU" className="min-w-64 flex-1">{(id) => <input id={id} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className={inputCls} />}</Field>
        <Button onClick={() => setCreating(true)}>New product</Button>
      </div>
      {list.error && <Notice tone="bad">{list.error}</Notice>}
      {!list.data && !list.error && <Skeleton className="h-48" />}
      {list.data?.products.map((p) => <ProductCard key={p.slug} p={p} onChanged={list.reload} />)}
      <div className="flex items-center gap-3 text-sm">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <span>Page {page} of {pages}</span>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}
function ProductCard({ p, onChanged }: { p: Product; onChanged: () => void }) {
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  async function setStatus(status: string) {
    const r = await api(`/api/admin/products/${p.slug}`, { method: "PATCH", body: { status } });
    setMsg(r.ok ? { tone: "ok", text: `Saved. Product is now ${status.toLowerCase()}.` } : { tone: "bad", text: r.error });
    if (r.ok) onChanged();
  }
  return (
    <section className="rounded-card border border-line bg-pearl p-5" aria-label={p.name}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">{p.name} {p.isDemo && <span className="text-xs font-semibold uppercase text-gold">Demo</span>}</h2>
        <Field label="Status">{(id) => <select id={id} value={p.status} onChange={(e) => setStatus(e.target.value)} className={inputCls}><option value="DRAFT">Draft (hidden)</option><option value="ACTIVE">Active (visible)</option><option value="ARCHIVED">Archived</option></select>}</Field>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted"><tr><th className="py-2 pr-2">SKU</th><th className="pr-2">Price ₹</th><th className="pr-2">MRP ₹</th><th className="pr-2">In stock</th><th className="pr-2">Held</th><th className="pr-2">Selling</th><th /></tr></thead>
          <tbody className="divide-y divide-line">{p.variants.map((v) => <VariantRow key={v.sku} v={v} onSaved={onChanged} />)}</tbody>
        </table>
      </div>
      {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
    </section>
  );
}
function VariantRow({ v, onSaved }: { v: Variant; onSaved: () => void }) {
  const [price, setPrice] = useState(fromPaise(v.pricePaise));
  const [mrp, setMrp] = useState(fromPaise(v.mrpPaise));
  const [stock, setStock] = useState(String(v.stockOnHand));
  const [active, setActive] = useState(v.isActive);
  const [state, setState] = useState<string>("");
  async function save() {
    setState("Saving…");
    const r = await api(`/api/admin/variants/${encodeURIComponent(v.sku)}`, { method: "PATCH", body: { pricePaise: toPaise(price), mrpPaise: toPaise(mrp), stockOnHand: Number(stock), isActive: active } });
    if (r.ok) {
      setState("Saved");
      onSaved();
    } else setState(r.error);
  }
  const small = "min-h-11 w-24 rounded-lg border border-line bg-white px-2";
  return (
    <tr>
      <td className="py-2 pr-2">{v.sku}<br /><span className="text-muted">{[v.size, v.colourName].filter(Boolean).join(" · ")}</span></td>
      <td className="pr-2"><input aria-label={`${v.sku} price in rupees`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={small} /></td>
      <td className="pr-2"><input aria-label={`${v.sku} MRP in rupees`} inputMode="decimal" value={mrp} onChange={(e) => setMrp(e.target.value)} className={small} /></td>
      <td className="pr-2"><input aria-label={`${v.sku} stock`} inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} className={small} /></td>
      <td className="pr-2">{v.stockReserved}</td>
      <td className="pr-2"><input type="checkbox" aria-label={`${v.sku} available to buy`} checked={active} onChange={(e) => setActive(e.target.checked)} className="h-5 w-5" /></td>
      <td className="py-2"><Button size="sm" variant="secondary" onClick={save}>Save</Button> <span role="status" className="text-xs text-muted">{state}</span></td>
    </tr>
  );
}
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
interface VRow { sku: string; size: string; colourName: string; colourHex: string; price: string; mrp: string; stock: string }
const blankRow = (): VRow => ({ sku: "", size: "", colourName: "", colourHex: "#d8a7b1", price: "", mrp: "", stock: "0" });
function NewProduct({ onDone }: { onDone: () => void }) {
  const meta = useFetch<{ categories: { slug: string; name: string; group: string }[]; collections: { slug: string; name: string }[] }>("/api/admin/catalog-meta");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [rows, setRows] = useState<VRow[]>([blankRow()]);
  const [collections, setCollections] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const setRow = (i: number, patch: Partial<VRow>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setIssues([]);
    const body = {
      slug: slug || slugify(name),
      name,
      categorySlug: f.get("category"),
      description: f.get("description"),
      highlights: String(f.get("highlights") ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
      material: f.get("material"),
      care: f.get("care"),
      countryOfOrigin: f.get("country"),
      images: [{ kind: "photo", src: f.get("imageUrl"), width: Number(f.get("imageW")), height: Number(f.get("imageH")), alt: f.get("imageAlt") }],
      returnEligible: f.get("returnEligible") === "on",
      status: f.get("status"),
      collections,
      variants: rows.map((r) => ({ sku: r.sku, size: r.size.trim() || null, colourName: r.colourName, colourHex: r.colourHex, pricePaise: toPaise(r.price), mrpPaise: toPaise(r.mrp), stockOnHand: Number(r.stock) })),
    };
    const r = await api("/api/admin/products", { method: "POST", body });
    setBusy(false);
    if (r.ok) return onDone();
    setError(r.error);
    setIssues(Object.entries(r.issues).map(([k, v]) => `${k}: ${v}`));
  }
  if (!meta.data) return <Skeleton className="h-64" />;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-card border border-line bg-pearl p-5">
      <h2 className="text-h3">New product</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">{(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} className={inputCls} />}</Field>
        <Field label="URL slug (auto from name)">{(id) => <input id={id} value={slug || slugify(name)} onChange={(e) => setSlug(e.target.value)} className={inputCls} />}</Field>
        <Field label="Category">{(id) => <select id={id} name="category" required defaultValue="" className={inputCls}><option value="" disabled>Choose…</option>{meta.data!.categories.map((c) => <option key={c.slug} value={c.slug}>{c.group} · {c.name}</option>)}</select>}</Field>
        <Field label="Publish as">{(id) => <select id={id} name="status" defaultValue="DRAFT" className={inputCls}><option value="DRAFT">Draft (hidden until you activate it)</option><option value="ACTIVE">Active (visible now)</option></select>}</Field>
      </div>
      <Field label="Description">{(id) => <textarea id={id} name="description" required maxLength={4000} rows={4} className={inputCls} />}</Field>
      <Field label="Highlights (one per line)">{(id) => <textarea id={id} name="highlights" rows={3} className={inputCls} />}</Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Material">{(id) => <input id={id} name="material" required maxLength={200} className={inputCls} />}</Field>
        <Field label="Care">{(id) => <input id={id} name="care" required maxLength={300} className={inputCls} />}</Field>
        <Field label="Country of origin">{(id) => <input id={id} name="country" required defaultValue="India" maxLength={60} className={inputCls} />}</Field>
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-4"><legend className="mb-1 text-sm font-semibold">Photo (a file in public/products/, or an https URL from a host allowed in next.config)</legend>
        <Field label="Image URL or /products/... path" className="sm:col-span-2">{(id) => <input id={id} name="imageUrl" required className={inputCls} />}</Field>
        <Field label="Width px">{(id) => <input id={id} name="imageW" inputMode="numeric" required className={inputCls} />}</Field>
        <Field label="Height px">{(id) => <input id={id} name="imageH" inputMode="numeric" required className={inputCls} />}</Field>
        <Field label="Describe the photo" className="sm:col-span-4">{(id) => <input id={id} name="imageAlt" required maxLength={200} className={inputCls} />}</Field>
      </fieldset>
      {meta.data.collections.length > 0 && (
        <fieldset className="flex flex-wrap gap-4"><legend className="mb-1 text-sm font-semibold">Collections</legend>
          {meta.data.collections.map((c) => <label key={c.slug} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={collections.includes(c.slug)} onChange={(e) => setCollections(e.target.checked ? [...collections, c.slug] : collections.filter((s) => s !== c.slug))} className="h-5 w-5" />{c.name}</label>)}
        </fieldset>
      )}
      <fieldset className="flex flex-col gap-3"><legend className="mb-1 text-sm font-semibold">Variants (sizes and colours). Prices are in ₹.</legend>
        {rows.map((r, i) => (
          <div key={i} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-7">
            <Field label="SKU">{(id) => <input id={id} value={r.sku} onChange={(e) => setRow(i, { sku: e.target.value })} required className={inputCls} />}</Field>
            <Field label="Size (blank if none)">{(id) => <input id={id} value={r.size} onChange={(e) => setRow(i, { size: e.target.value })} className={inputCls} />}</Field>
            <Field label="Colour name">{(id) => <input id={id} value={r.colourName} onChange={(e) => setRow(i, { colourName: e.target.value })} required className={inputCls} />}</Field>
            <Field label="Colour">{(id) => <input id={id} type="color" value={r.colourHex} onChange={(e) => setRow(i, { colourHex: e.target.value })} className={inputCls} />}</Field>
            <Field label="Price ₹">{(id) => <input id={id} inputMode="decimal" value={r.price} onChange={(e) => setRow(i, { price: e.target.value })} required className={inputCls} />}</Field>
            <Field label="MRP ₹">{(id) => <input id={id} inputMode="decimal" value={r.mrp} onChange={(e) => setRow(i, { mrp: e.target.value })} required className={inputCls} />}</Field>
            <Field label="Stock">{(id) => <input id={id} inputMode="numeric" value={r.stock} onChange={(e) => setRow(i, { stock: e.target.value })} required className={inputCls} />}</Field>
            {rows.length > 1 && <Button type="button" size="sm" variant="ghost" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove this variant</Button>}
          </div>
        ))}
        <div><Button type="button" size="sm" variant="secondary" onClick={() => setRows([...rows, blankRow()])}>Add a variant</Button></div>
      </fieldset>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="returnEligible" defaultChecked className="h-5 w-5" /> Eligible for returns</label>
      {error && <Notice tone="bad">{error}</Notice>}
      {issues.length > 0 && <ul className="text-sm text-cherry">{issues.map((i) => <li key={i}>{i}</li>)}</ul>}
      <div className="flex gap-3"><Button type="submit" loading={busy}>Create product</Button><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button></div>
    </form>
  );
}
