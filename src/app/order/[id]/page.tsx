import type { Metadata } from "next";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Suspense } from "react";
import { CatalogImage } from "@/components/product/catalog-image";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatINR } from "@/lib/money";
import { getOrderForViewer } from "@/server/services/checkout";
import { OrderStatusPoller } from "./order-status-poller";

export const metadata: Metadata = { title: "Your Order", robots: { index: false, follow: false } };

const STATUS_COPY: Record<string, { title: string; body: string; tone: "ok" | "wait" | "bad" }> = {
  pending_payment: { title: "Confirming your payment…", body: "This usually takes a few seconds. You can keep this page open.", tone: "wait" },
  payment_failed: { title: "Payment didn't go through", body: "No money was taken for this attempt. You can try again from checkout.", tone: "bad" },
  confirmed: { title: "Thank you! Your order is confirmed.", body: "We're getting your pretty things ready.", tone: "ok" },
  packed: { title: "Your order is packed", body: "It will be handed to the courier soon.", tone: "ok" },
  shipped: { title: "Your order is on its way", body: "", tone: "ok" },
  delivered: { title: "Delivered", body: "We hope you love it.", tone: "ok" },
  cancelled: { title: "This order was cancelled", body: "If you were charged, the amount will be refunded to your original payment method.", tone: "bad" },
  refunded: { title: "Refunded", body: "The amount has been refunded to your original payment method.", tone: "bad" },
  return_requested: { title: "Return requested", body: "", tone: "wait" },
  returned: { title: "Returned", body: "", tone: "wait" },
};

async function OrderView({ params, searchParams }: PageProps<"/order/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : null;
  const order = await getOrderForViewer(id, token);
  if (!order) {
    return (
      <EmptyState title="We couldn't open this order" action={<ButtonLink href="/">Go home</ButtonLink>}>
        Use the link from your confirmation email to view your order.
      </EmptyState>
    );
  }
  const copy = STATUS_COPY[order.status] ?? STATUS_COPY.pending_payment;
  const Icon = copy.tone === "ok" ? CheckCircle2 : copy.tone === "bad" ? XCircle : Clock;
  const a = order.shippingAddress;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-card border border-line bg-pearl p-6 text-center sm:p-10">
        <Icon aria-hidden className={copy.tone === "ok" ? "mx-auto h-12 w-12 text-berry" : copy.tone === "bad" ? "mx-auto h-12 w-12 text-cherry" : "mx-auto h-12 w-12 text-gold"} />
        <p className="eyebrow mt-4">Order {order.number}</p>
        <h1 className="mt-2 text-h1">{copy.title}</h1>
        {copy.body && <p className="mt-3 text-muted">{copy.body}</p>}
        {order.status === "confirmed" && <p className="mt-2 text-sm text-muted">A confirmation will be sent to {order.email}.</p>}
        {order.status === "pending_payment" && <OrderStatusPoller />}
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_16rem]">
        <section aria-labelledby="items-h">
          <h2 id="items-h" className="text-h3">
            Items
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {order.items.map((i) => (
              <li key={i.sku} className="flex gap-4 py-3">
                <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-lg">
                  <CatalogImage image={i.image} sizes="64px" />
                </div>
                <div className="flex-1 text-sm">
                  <p className="font-semibold">{i.productName}</p>
                  <p className="text-muted">
                    {i.variantLabel} × {i.quantity}
                  </p>
                </div>
                <p className="text-sm font-bold tabular-nums">{formatINR(i.lineTotalPaise)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatINR(order.subtotalPaise)}</dd>
            </div>
            {order.discountPaise > 0 && (
              <div className="flex justify-between text-cherry">
                <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                <dd>−{formatINR(order.discountPaise)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Shipping</dt>
              <dd>{order.shippingPaise ? formatINR(order.shippingPaise) : "Free"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
              <dt>Total</dt>
              <dd>{formatINR(order.totalPaise)}</dd>
            </div>
          </dl>
        </section>
        <section aria-labelledby="addr-h">
          <h2 id="addr-h" className="text-h3">
            Delivery
          </h2>
          <address className="mt-3 text-sm not-italic leading-relaxed">
            {a.fullName}
            <br />
            {a.line1}
            {a.line2 ? (
              <>
                <br />
                {a.line2}
              </>
            ) : null}
            <br />
            {a.city}, {a.state} {a.pincode}
            <br />
            {a.phone}
          </address>
        </section>
      </div>
      <div className="mt-10 text-center">
        <ButtonLink href="/shop" variant="secondary">
          Continue shopping
        </ButtonLink>
      </div>
    </div>
  );
}

export default function OrderPage(props: PageProps<"/order/[id]">) {
  return (
    <div className="container-pw py-10">
      <Suspense fallback={<Skeleton className="mx-auto h-64 max-w-3xl" />}>
        <OrderView {...props} />
      </Suspense>
    </div>
  );
}
