"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { AlertCircle, Lock, ShoppingBag } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { PricedLine } from "@/server/services/catalog";
import type { PaymentPayload } from "@/server/services/checkout";
import type { Totals } from "@/server/services/pricing";
import { CatalogImage } from "@/components/product/catalog-image";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { INDIAN_STATES } from "@/lib/checkout-schema";
import { formatINR } from "@/lib/money";
import { useCartItems, type CartItem } from "@/lib/stores/cart-store";
import { clearCart } from "@/lib/stores/cart-store";

interface QuoteResponse {
  lines: PricedLine[];
  totals: Totals;
  coupon: { code: string; discountPaise: number } | null;
  couponError: string | null;
  pincode: { serviceable: boolean; reason?: string; etaDays?: [number, number] | null } | null;
}

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", cb: (r: { error: { metadata?: { payment_id?: string }; description?: string } }) => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Razorpay Checkout"));
    document.body.appendChild(s);
  });
}

const cartKey = (items: CartItem[]) => items.map((i) => `${i.sku}:${i.quantity}`).join("|");

/** One idempotency key per cart contents, so a repeated click never creates a second order. */
function checkoutKeyFor(items: CartItem[]): string {
  const k = `pw-checkout-key:${cartKey(items)}`;
  let v = sessionStorage.getItem(k);
  if (!v) {
    v = crypto.randomUUID();
    sessionStorage.setItem(k, v);
  }
  return v;
}

function Field({ label, error, children, hint }: { label: string; error?: string; children: (id: string, describedBy?: string) => ReactNode; hint?: string }) {
  const id = useId();
  const desc = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children(id, desc)}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="flex items-center gap-1 text-sm font-semibold text-cherry">
          <AlertCircle aria-hidden className="h-4 w-4" />
          {error}
        </p>
      )}
    </div>
  );
}

const inputCls = (error?: string) =>
  clsx("min-h-12 w-full rounded-xl border bg-pearl px-4 text-base outline-none transition-colors focus:border-berry", error ? "border-cherry" : "border-line");

type Form = { fullName: string; email: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string };
const EMPTY: Form = { fullName: "", email: "", phone: "", line1: "", line2: "", landmark: "", city: "", state: "", pincode: "" };
const FIELD_PATH: Record<string, keyof Form> = {
  "contact.fullName": "fullName",
  "contact.email": "email",
  "contact.phone": "phone",
  "address.line1": "line1",
  "address.line2": "line2",
  "address.landmark": "landmark",
  "address.city": "city",
  "address.state": "state",
  "address.pincode": "pincode",
};

export function CheckoutClient({ paymentsReady, testMode }: { paymentsReady: boolean; testMode: boolean }) {
  const router = useRouter();
  const items = useCartItems();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [couponInput, setCouponInput] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [quote, setQuote] = useState<{ key: string; data: QuoteResponse } | null>(null);
  const [closedMessage, setClosedMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "placing" | "paying" | "verifying" } | { kind: "error"; message: string }>({ kind: "idle" });
  const [pending, setPending] = useState<{ payment: PaymentPayload; failedPaymentId?: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const pin = form.pincode.length === 6 ? form.pincode : "";
  const quoteKey = `${cartKey(items)}#${couponCode}#${pin}#${form.email}`;

  useEffect(() => {
    if (items.length === 0) return;
    const controller = new AbortController();
    const t = window.setTimeout(() => {
      fetch("/api/checkout/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, couponCode, email: form.email.includes("@") ? form.email : "", pincode: pin }),
        signal: controller.signal,
      })
        .then(async (r) => {
          const body = await r.json();
          if (r.status === 503) setClosedMessage(body.message ?? "Checkout isn't open yet.");
          else if (r.ok) {
            setClosedMessage(null);
            setQuote({ key: quoteKey, data: body as QuoteResponse });
          }
        })
        .catch(() => {});
    }, 250);
    return () => {
      window.clearTimeout(t);
      controller.abort();
    };
    // quoteKey captures every input that changes the price.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);

  const data = quote?.data ?? null;
  const blockedLines = useMemo(() => data?.lines.filter((l) => l.issue) ?? [], [data]);
  const pinMsg = data?.pincode && quote?.key.includes(`#${pin}#`) ? data.pincode : null;

  const set = (k: keyof Form) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  async function openPayment(payment: PaymentPayload) {
    setStatus({ kind: "paying" });
    try {
      await loadRazorpay();
    } catch {
      setPending({ payment });
      setStatus({ kind: "error", message: "We couldn't load the secure payment window. Check your connection and try again. Nothing was charged." });
      return;
    }
    const rz = new window.Razorpay!({
      key: payment.razorpay.keyId,
      order_id: payment.razorpay.orderId,
      amount: payment.razorpay.amount,
      currency: payment.razorpay.currency,
      name: payment.razorpay.name,
      description: payment.razorpay.description,
      prefill: payment.razorpay.prefill,
      theme: { color: "#762D43" },
      handler: async (resp: RazorpayResponse) => {
        setStatus({ kind: "verifying" });
        try {
          const r = await fetch("/api/checkout/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: payment.orderId, ...resp }),
          });
          const body = await r.json();
          if (r.ok || r.status === 202) {
            clearCart();
            router.push(`/order/${payment.orderId}?t=${encodeURIComponent(payment.accessToken)}`);
            return;
          }
          setPending({ payment });
          setStatus({ kind: "error", message: body.message ?? "We couldn't confirm the payment." });
        } catch {
          // The webhook will still confirm a real payment; send them to the order page.
          clearCart();
          router.push(`/order/${payment.orderId}?t=${encodeURIComponent(payment.accessToken)}`);
        }
      },
      modal: {
        ondismiss: () => {
          setPending((p) => p ?? { payment });
          setStatus({ kind: "error", message: "Payment not completed. Your items are reserved for a few minutes, so you can try again." });
        },
      },
    });
    rz.on("payment.failed", (r) => {
      setPending({ payment, failedPaymentId: r.error.metadata?.payment_id });
    });
    rz.open();
  }

  async function retry() {
    if (!pending) return;
    setStatus({ kind: "placing" });
    const r = await fetch("/api/checkout/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: pending.payment.orderId, token: pending.payment.accessToken, failedPaymentId: pending.failedPaymentId }),
    });
    const body = await r.json();
    if (!r.ok) {
      setPending(null);
      setStatus({ kind: "error", message: body.message ?? "This checkout has ended. Please try again." });
      sessionStorage.removeItem(`pw-checkout-key:${cartKey(items)}`);
      return;
    }
    setPending({ payment: body.payment });
    await openPayment(body.payment);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status.kind === "placing" || status.kind === "paying" || status.kind === "verifying") return;
    setStatus({ kind: "placing" });
    setErrors({});
    let res: Response;
    try {
      res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkoutKey: checkoutKeyFor(items),
          items,
          couponCode,
          contact: { fullName: form.fullName, email: form.email, phone: form.phone },
          address: { line1: form.line1, line2: form.line2, landmark: form.landmark, city: form.city, state: form.state, pincode: form.pincode },
        }),
      });
    } catch {
      setStatus({ kind: "error", message: "Network problem. Please try again; you won't be charged twice." });
      return;
    }
    const body = await res.json();
    if (res.status === 422 && body.issues) {
      const next: Partial<Record<keyof Form, string>> = {};
      for (const i of body.issues as { path: string; message: string }[]) {
        const k = FIELD_PATH[i.path];
        if (k && !next[k]) next[k] = i.message;
      }
      setErrors(next);
      setStatus({ kind: "error", message: "Please check the highlighted fields." });
      window.setTimeout(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 0);
      return;
    }
    if (!res.ok) {
      if (body.code === "out_of_stock" || body.code === "cart_changed") sessionStorage.removeItem(`pw-checkout-key:${cartKey(items)}`);
      setStatus({ kind: "error", message: body.message ?? "Something went wrong. Nothing was charged." });
      return;
    }
    setPending({ payment: body.payment });
    await openPayment(body.payment);
  }

  if (items.length === 0) {
    return (
      <EmptyState title="Your bag is empty" icon={<ShoppingBag aria-hidden className="h-8 w-8" />} action={<ButtonLink href="/shop">Start shopping</ButtonLink>}>
        Add something pretty to check out.
      </EmptyState>
    );
  }

  const busy = status.kind === "placing" || status.kind === "paying" || status.kind === "verifying";
  const canPay = paymentsReady && !closedMessage && !!data && blockedLines.length === 0 && data.lines.length > 0;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_24rem]">
      <form ref={formRef} onSubmit={submit} noValidate className="space-y-10" aria-busy={busy || undefined}>
        {testMode && (
          <p role="note" className="rounded-card border border-gold/60 bg-gold-soft/40 p-4 text-sm">
            <strong>Test mode.</strong> Payments use Razorpay test keys. No real money moves.
          </p>
        )}
        <fieldset className="space-y-4">
          <legend className="mb-2 font-serif text-h3 text-berry">1. Contact</legend>
          <Field label="Full name" error={errors.fullName}>
            {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.fullName || undefined} autoComplete="name" value={form.fullName} onChange={set("fullName")} className={inputCls(errors.fullName)} maxLength={80} required />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" error={errors.email} hint="For your order confirmation.">
              {(id, d) => <input id={id} type="email" inputMode="email" aria-describedby={d} aria-invalid={!!errors.email || undefined} autoComplete="email" value={form.email} onChange={set("email")} className={inputCls(errors.email)} maxLength={254} required />}
            </Field>
            <Field label="Mobile number" error={errors.phone} hint="For delivery updates from the courier.">
              {(id, d) => <input id={id} type="tel" inputMode="tel" aria-describedby={d} aria-invalid={!!errors.phone || undefined} autoComplete="tel-national" value={form.phone} onChange={set("phone")} className={inputCls(errors.phone)} maxLength={16} required />}
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 font-serif text-h3 text-berry">2. Delivery address</legend>
          <Field label="House / flat and street" error={errors.line1}>
            {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.line1 || undefined} autoComplete="address-line1" value={form.line1} onChange={set("line1")} className={inputCls(errors.line1)} maxLength={120} required />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Area / locality (optional)" error={errors.line2}>
              {(id, d) => <input id={id} aria-describedby={d} autoComplete="address-line2" value={form.line2} onChange={set("line2")} className={inputCls(errors.line2)} maxLength={120} />}
            </Field>
            <Field label="Landmark (optional)" error={errors.landmark}>
              {(id, d) => <input id={id} aria-describedby={d} value={form.landmark} onChange={set("landmark")} className={inputCls(errors.landmark)} maxLength={80} />}
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="Pincode"
              error={errors.pincode ?? (pinMsg && !pinMsg.serviceable ? (pinMsg.reason === "invalid" ? "Please enter a valid pincode." : "Sorry, we don't deliver here yet.") : undefined)}
              hint={pinMsg?.serviceable ? (pinMsg.etaDays ? `Delivers in ${pinMsg.etaDays[0]}–${pinMsg.etaDays[1]} days` : "We deliver here") : undefined}
            >
              {(id, d) => (
                <input
                  id={id}
                  inputMode="numeric"
                  aria-describedby={d}
                  aria-invalid={!!errors.pincode || (pinMsg ? !pinMsg.serviceable : false) || undefined}
                  autoComplete="postal-code"
                  value={form.pincode}
                  onChange={(e) => set("pincode")({ target: { value: e.target.value.replace(/\D/g, "").slice(0, 6) } })}
                  className={inputCls(errors.pincode)}
                  required
                />
              )}
            </Field>
            <Field label="City" error={errors.city}>
              {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.city || undefined} autoComplete="address-level2" value={form.city} onChange={set("city")} className={inputCls(errors.city)} maxLength={60} required />}
            </Field>
            <Field label="State" error={errors.state}>
              {(id, d) => (
                <select id={id} aria-describedby={d} aria-invalid={!!errors.state || undefined} autoComplete="address-level1" value={form.state} onChange={set("state")} className={inputCls(errors.state)} required>
                  <option value="">Choose…</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-serif text-h3 text-berry">3. Payment</legend>
          <p className="text-sm text-muted">
            Pay securely with UPI, cards or net banking in Razorpay&apos;s payment window. We never see or store your card details.
          </p>
          {closedMessage && (
            <p role="alert" className="mt-4 rounded-card border border-cherry/40 bg-blush-soft p-4 text-sm font-semibold text-berry">
              {closedMessage}
            </p>
          )}
          {!paymentsReady && !closedMessage && (
            <p role="alert" className="mt-4 rounded-card border border-cherry/40 bg-blush-soft p-4 text-sm font-semibold text-berry">
              Online payments aren&apos;t set up yet, so we can&apos;t take orders. Nothing will be charged.
            </p>
          )}
          {status.kind === "error" && (
            <p role="alert" className="mt-4 text-sm font-semibold text-cherry">
              {status.message}
            </p>
          )}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {pending && status.kind === "error" ? (
              <Button size="lg" onClick={retry} icon={<Lock aria-hidden className="h-4 w-4" />}>
                Try payment again
              </Button>
            ) : (
              <Button
                type="submit"
                size="lg"
                disabled={!canPay}
                loading={busy}
                loadingLabel={status.kind === "verifying" ? "Confirming payment" : "Opening secure payment"}
                icon={<Lock aria-hidden className="h-4 w-4" />}
              >
                {data ? `Pay ${formatINR(data.totals.totalPaise)}` : "Pay securely"}
              </Button>
            )}
            <ButtonLink href="/cart" variant="secondary" size="lg">
              Back to bag
            </ButtonLink>
          </div>
        </fieldset>
      </form>

      <aside aria-label="Order summary" className="h-fit space-y-5 rounded-card border border-line bg-pearl p-6 lg:sticky lg:top-24">
        <h2 className="text-h3">Order summary</h2>
        {!data ? (
          <div className="space-y-3">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line">
              {data.lines.map((l) => (
                <li key={l.sku} className="flex gap-3 py-3">
                  <div className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden rounded-lg">
                    <CatalogImage image={l.image} sizes="56px" />
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold leading-snug">{l.productName}</p>
                    <p className="text-muted">
                      {l.variantLabel} × {l.quantity}
                    </p>
                    {l.issue && <p className="font-semibold text-cherry">{l.issue === "unavailable" ? "Sold out" : `Only ${l.available} left`}</p>}
                  </div>
                  <p className="text-sm font-bold tabular-nums">{formatINR(l.lineTotalPaise)}</p>
                </li>
              ))}
            </ul>
            {blockedLines.length > 0 && (
              <p className="text-sm font-semibold text-cherry">
                Some items changed. <Link href="/cart" className="underline">Update your bag</Link> to continue.
              </p>
            )}

            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setCouponCode(couponInput.trim().toUpperCase());
              }}
            >
              <label htmlFor="coupon" className="sr-only">
                Discount code
              </label>
              <input
                id="coupon"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32))}
                placeholder="Discount code"
                className="min-h-11 flex-1 rounded-full border border-line bg-ivory px-4 text-sm"
              />
              <Button type="submit" size="sm" variant="secondary">
                Apply
              </Button>
            </form>
            {couponCode && data.couponError && (
              <p role="alert" className="text-sm font-semibold text-cherry">
                {data.couponError}
              </p>
            )}

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatINR(data.totals.subtotalPaise)}</dd>
              </div>
              {data.totals.discountPaise > 0 && (
                <div className="flex justify-between font-semibold text-cherry">
                  <dt>Discount {data.coupon ? `(${data.coupon.code})` : ""}</dt>
                  <dd className="tabular-nums">−{formatINR(data.totals.discountPaise)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd className="tabular-nums">{data.totals.shippingPaise === 0 ? "Free" : formatINR(data.totals.shippingPaise)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatINR(data.totals.totalPaise)}</dd>
              </div>
              {data.totals.taxPaise != null && <p className="text-xs text-muted">Includes {formatINR(data.totals.taxPaise)} GST.</p>}
            </dl>
          </>
        )}
      </aside>
    </div>
  );
}
