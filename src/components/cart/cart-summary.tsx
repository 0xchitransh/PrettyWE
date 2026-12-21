import type { PricedCart } from "@/lib/stores/use-priced-cart";
import { formatINR } from "@/lib/money";

export function FreeShippingProgress({ subtotalPaise, thresholdPaise }: { subtotalPaise: number; thresholdPaise: number | null }) {
  if (thresholdPaise == null) return null;
  const remaining = Math.max(0, thresholdPaise - subtotalPaise);
  const pct = Math.min(100, Math.round((subtotalPaise / thresholdPaise) * 100));
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">
        {remaining === 0 ? "Your order ships free." : `Add ${formatINR(remaining)} more for free shipping.`}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-blush-soft" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress to free shipping">
        <div className="h-full origin-left rounded-full bg-berry transition-transform duration-500" style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
    </div>
  );
}

export function CartTotals({ data }: { data: PricedCart }) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between">
        <dt>Subtotal</dt>
        <dd className="font-bold tabular-nums">{formatINR(data.subtotalPaise)}</dd>
      </div>
      {data.savingsPaise > 0 && (
        <div className="flex justify-between text-cherry">
          <dt className="font-semibold">You save on MRP</dt>
          <dd className="font-bold tabular-nums">{formatINR(data.savingsPaise)}</dd>
        </div>
      )}
      <div className="flex justify-between text-muted">
        <dt>Shipping</dt>
        <dd>Calculated at checkout</dd>
      </div>
      <p className="pt-1 text-xs text-muted">Discount codes, delivery charges and the final total are shown at checkout.</p>
    </dl>
  );
}
