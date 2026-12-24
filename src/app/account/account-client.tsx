"use client";
import clsx from "clsx";
import Link from "next/link";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { INDIAN_STATES } from "@/lib/checkout-schema";
import { formatINR } from "@/lib/money";
import { getWishlist, setWishlist } from "@/lib/stores/wishlist-store";
interface User { id: string; email: string; name: string; role: "CUSTOMER" | "ADMIN" }
interface Address { id: string; fullName: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string; isDefault: boolean }
interface OrderSummary {
  id: string; number: string; status: string; createdAt: string; totalPaise: number; carrier: string | null; trackingNumber: string | null; canRequestReturn: boolean;
  items: { sku: string; productName: string; variantLabel: string; quantity: number }[];
}
type ApiError = { error?: string; issues?: { path: string; message: string }[] };
async function api<T>(url: string, init?: { method?: string; body?: unknown }): Promise<{ ok: true; data: T } | { ok: false; error: string; issues: Record<string, string> }> {
  try {
    const res = await fetch(url, {
      method: init?.method ?? "GET",
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as T & ApiError;
    if (!res.ok) return { ok: false, error: data.error ?? "Something went wrong. Please try again.", issues: Object.fromEntries((data.issues ?? []).map((i) => [i.path, i.message])) };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "We couldn't reach the server. Please check your connection.", issues: {} };
  }
}
/** Merges this browser's wishlist into the account and keeps the combined list on this device. */
async function syncWishlist() {
  const r = await api<{ slugs: string[] }>("/api/account/wishlist", { method: "PUT", body: { slugs: getWishlist() } });
  if (r.ok) setWishlist(r.data.slugs);
}
const STATUS_LABEL: Record<string, string> = {
  confirmed: "Confirmed", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled",
  return_requested: "Return requested", returned: "Returned", refunded: "Refunded",
};
const inputCls = (error?: string) => clsx("min-h-12 w-full rounded-xl border bg-pearl px-4 text-base outline-none transition-colors focus:border-berry", error ? "border-cherry" : "border-line");
function Field({ label, error, children }: { label: string; error?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {children(id)}
      {error && <p role="alert" className="text-sm font-semibold text-cherry">{error}</p>}
    </div>
  );
}
export function AccountClient() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void (async () => {
      const r = await api<{ user: User | null }>("/api/auth/me");
      if (!live) return;
      setUser(r.ok ? r.data.user : null);
      if (r.ok && r.data.user) void syncWishlist();
    })();
    return () => { live = false; };
  }, []);
  if (user === undefined) return <Skeleton className="h-72" />;
  if (!user) return <SignIn onDone={(u) => { setUser(u); void syncWishlist(); }} />;
  return <Dashboard user={user} onSignOut={() => setUser(null)} />;
}
function SignIn({ onDone }: { onDone: (u: User) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [info, setInfo] = useState("");
  async function forgot(e: React.MouseEvent<HTMLButtonElement>) {
    const form = e.currentTarget.form;
    const email = String(new FormData(form!).get("email") ?? "").trim();
    if (!email) return setError("Enter your email above first, then choose “Forgot password”.");
    setError("");
    const r = await api<{ message: string }>("/api/auth/forgot", { method: "POST", body: { email } });
    if (r.ok) setInfo(r.data.message);
    else setError(r.error);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setInfo("");
    setBusy(true);
    setError("");
    setIssues({});
    const body = mode === "login" ? { email: f.get("email"), password: f.get("password") } : { name: f.get("name"), email: f.get("email"), password: f.get("password") };
    const r = await api<{ user: User }>(`/api/auth/${mode}`, { method: "POST", body });
    setBusy(false);
    if (r.ok) onDone(r.data.user);
    else {
      setError(r.error);
      setIssues(r.issues);
    }
  }
  return (
    <div className="rounded-card border border-line bg-pearl p-6">
      <div role="tablist" aria-label="Sign in or create an account" className="mb-6 flex gap-2">
        {(["login", "register"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => { setMode(m); setError(""); setIssues({}); }}
            className={clsx("min-h-11 rounded-full px-5 text-sm font-bold", mode === m ? "bg-berry text-white" : "text-berry hover:bg-blush-soft")}>
            {m === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {mode === "register" && (
          <Field label="Full name" error={issues.name}>{(id) => <input id={id} name="name" autoComplete="name" required maxLength={80} className={inputCls(issues.name)} />}</Field>
        )}
        <Field label="Email" error={issues.email}>{(id) => <input id={id} name="email" type="email" autoComplete="email" required maxLength={254} className={inputCls(issues.email)} />}</Field>
        <Field label="Password" error={issues.password}>
          {(id) => <input id={id} name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 8 : undefined} maxLength={128} className={inputCls(issues.password)} />}
        </Field>
        {error && <p role="alert" className="text-sm font-semibold text-cherry">{error}</p>}
        {info && <p role="status" className="text-sm font-semibold text-berry">{info}</p>}
        <Button type="submit" loading={busy}>{mode === "login" ? "Sign in" : "Create account"}</Button>
        {mode === "login" && <button type="button" onClick={forgot} className="min-h-11 self-start text-sm font-semibold text-berry underline">Forgot password?</button>}
      </form>
      <p className="mt-4 text-sm text-muted">Your bag and wishlist on this device are kept, and your wishlist is added to your account when you sign in.</p>
    </div>
  );
}
function Dashboard({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  async function signOut() {
    await api("/api/auth/logout", { method: "POST" });
    onSignOut();
  }
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-pearl p-6">
        <div>
          <p className="text-lg font-bold">{user.name}</p>
          <p className="text-sm text-muted">{user.email}</p>
        </div>
        <div className="flex gap-3">
          <Link href="/wishlist" className="inline-flex min-h-11 items-center text-sm font-semibold text-berry underline">Wishlist</Link>
          <Button variant="secondary" size="sm" onClick={signOut}>Sign out</Button>
        </div>
      </div>
      <Orders />
      <Addresses />
      <ChangePassword />
    </div>
  );
}
function Orders() {
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const reload = () => setTick((t) => t + 1);
  useEffect(() => {
    let live = true;
    void api<{ orders: OrderSummary[] }>("/api/account/orders").then((r) => {
      if (!live) return;
      if (r.ok) setOrders(r.data.orders);
      else setError(r.error);
    });
    return () => { live = false; };
  }, [tick]);
  async function requestReturn(id: string) {
    const reason = window.prompt("Why would you like to return this order?");
    if (!reason || reason.trim().length < 3) return;
    const r = await api(`/api/account/orders/${id}/return`, { method: "POST", body: { reason } });
    if (!r.ok) window.alert(r.error);
    reload();
  }
  return (
    <section aria-labelledby="orders-h">
      <h2 id="orders-h" className="text-h3">Your orders</h2>
      {error && <p role="alert" className="mt-3 text-cherry">{error}</p>}
      {!orders && !error && <Skeleton className="mt-3 h-24" />}
      {orders?.length === 0 && <p className="mt-3 text-muted">No orders yet. Orders you place while signed in will appear here.</p>}
      <ul className="mt-3 flex flex-col gap-4">
        {orders?.map((o) => (
          <li key={o.id} className="rounded-card border border-line bg-pearl p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-bold">{o.number}</p>
              <p className="text-sm font-semibold text-berry">{STATUS_LABEL[o.status] ?? o.status}</p>
            </div>
            <p className="text-sm text-muted">{new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {formatINR(o.totalPaise)}</p>
            <ul className="mt-2 text-sm">
              {o.items.map((i) => <li key={i.sku}>{i.productName} ({i.variantLabel}) × {i.quantity}</li>)}
            </ul>
            {o.trackingNumber && <p className="mt-2 text-sm">Courier: {o.carrier} · Tracking: {o.trackingNumber}</p>}
            {o.canRequestReturn && <Button variant="secondary" size="sm" className="mt-3" onClick={() => requestReturn(o.id)}>Request a return</Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
function Addresses() {
  const [list, setList] = useState<Address[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const reload = () => setTick((t) => t + 1);
  useEffect(() => {
    let live = true;
    void api<{ addresses: Address[] }>("/api/account/addresses").then((r) => {
      if (live && r.ok) setList(r.data.addresses);
    });
    return () => { live = false; };
  }, [tick]);
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setError("");
    setIssues({});
    const r = await api("/api/account/addresses", { method: "POST", body: f });
    if (r.ok) {
      setAdding(false);
      reload();
    } else {
      setError(r.error);
      setIssues(r.issues);
    }
  }
  async function remove(id: string) {
    await api(`/api/account/addresses/${id}`, { method: "DELETE" });
    reload();
  }
  const text = (name: string, label: string, auto: string, req = true) => (
    <Field label={label} error={issues[name]}>{(id) => <input id={id} name={name} autoComplete={auto} required={req} maxLength={120} className={inputCls(issues[name])} />}</Field>
  );
  return (
    <section aria-labelledby="addr-h">
      <h2 id="addr-h" className="text-h3">Saved addresses</h2>
      {list?.length === 0 && !adding && <p className="mt-3 text-muted">No saved addresses yet.</p>}
      <ul className="mt-3 flex flex-col gap-3">
        {list?.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 rounded-card border border-line bg-pearl p-5 text-sm">
            <address className="not-italic">
              <strong>{a.fullName}</strong>{a.isDefault && <span className="ml-2 text-xs font-bold uppercase text-berry">Default</span>}<br />
              {a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}, {a.state} {a.pincode}<br />{a.phone}
            </address>
            <Button variant="ghost" size="sm" onClick={() => remove(a.id)}>Remove</Button>
          </li>
        ))}
      </ul>
      {adding ? (
        <form onSubmit={add} className="mt-4 flex flex-col gap-4 rounded-card border border-line bg-pearl p-5" noValidate>
          {text("fullName", "Full name", "name")}
          {text("phone", "Mobile number", "tel-national")}
          {text("line1", "House / flat and street", "address-line1")}
          {text("line2", "Area / locality (optional)", "address-line2", false)}
          {text("city", "City", "address-level2")}
          <Field label="State" error={issues.state}>
            {(id) => (
              <select id={id} name="state" required defaultValue="" className={inputCls(issues.state)}>
                <option value="" disabled>Choose your state</option>
                {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            )}
          </Field>
          {text("pincode", "Pincode", "postal-code")}
          {error && <p role="alert" className="text-sm font-semibold text-cherry">{error}</p>}
          <div className="flex gap-3">
            <Button type="submit">Save address</Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" className="mt-4" onClick={() => setAdding(true)}>Add an address</Button>
      )}
    </section>
  );
}

function ChangePassword() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const r = await api("/api/account/password", { method: "POST", body: { current: f.get("current"), next: f.get("next") } });
    if (r.ok) {
      form.reset();
      setMsg({ ok: true, text: "Password changed. Other devices have been signed out." });
    } else setMsg({ ok: false, text: r.issues.next ?? r.error });
  }
  return (
    <section aria-labelledby="pw-h">
      <h2 id="pw-h" className="text-h3">Change password</h2>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-4 rounded-card border border-line bg-pearl p-5">
        <Field label="Current password">{(id) => <input id={id} name="current" type="password" autoComplete="current-password" required maxLength={128} className={inputCls()} />}</Field>
        <Field label="New password (8 or more characters)">{(id) => <input id={id} name="next" type="password" autoComplete="new-password" required minLength={8} maxLength={128} className={inputCls()} />}</Field>
        {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm font-semibold text-berry" : "text-sm font-semibold text-cherry"}>{msg.text}</p>}
        <div><Button type="submit" variant="secondary">Change password</Button></div>
      </form>
    </section>
  );
}
