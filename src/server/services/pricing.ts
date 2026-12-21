import type { Paise } from "@/lib/money";

export interface CouponRule {
  code: string;
  type: "PERCENT" | "FLAT";
  /** PERCENT: basis points. FLAT: paise. */
  value: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  startsAt: Date;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  perCustomerLimit: number | null;
  isActive: boolean;
}

export type CouponCheck =
  | { ok: true; discountPaise: Paise }
  | { ok: false; reason: "inactive" | "not_started" | "expired" | "min_order" | "used_up" | "customer_limit"; message: string };

/** Pure coupon rules. Usage counts are re-checked atomically when the order is confirmed. */
export function checkCoupon(rule: CouponRule, subtotalPaise: Paise, customerUses: number, now: Date): CouponCheck {
  if (!rule.isActive) return { ok: false, reason: "inactive", message: "This code isn't valid." };
  if (now < rule.startsAt) return { ok: false, reason: "not_started", message: "This code isn't active yet." };
  if (rule.endsAt && now > rule.endsAt) return { ok: false, reason: "expired", message: "This code has expired." };
  if (subtotalPaise < rule.minOrderPaise) {
    return { ok: false, reason: "min_order", message: `Add ₹${Math.ceil((rule.minOrderPaise - subtotalPaise) / 100)} more to use this code.` };
  }
  if (rule.usageLimit != null && rule.usedCount >= rule.usageLimit) return { ok: false, reason: "used_up", message: "This code has been fully redeemed." };
  if (rule.perCustomerLimit != null && customerUses >= rule.perCustomerLimit) {
    return { ok: false, reason: "customer_limit", message: "You've already used this code." };
  }
  let discount = rule.type === "PERCENT" ? Math.floor((subtotalPaise * rule.value) / 10_000) : rule.value;
  if (rule.maxDiscountPaise != null) discount = Math.min(discount, rule.maxDiscountPaise);
  return { ok: true, discountPaise: Math.max(0, Math.min(discount, subtotalPaise)) };
}

export interface ShippingRule {
  flatFeePaise: Paise;
  freeThresholdPaise: Paise | null;
}

export interface Totals {
  subtotalPaise: Paise;
  discountPaise: Paise;
  shippingPaise: Paise;
  totalPaise: Paise;
  /** GST included in the total; null unless every line has a rate. */
  taxPaise: Paise | null;
}

export function computeTotals(
  lines: { lineTotalPaise: Paise; gstRateBps: number | null }[],
  discountPaise: Paise,
  shipping: ShippingRule,
): Totals {
  const subtotalPaise = lines.reduce((s, l) => s + l.lineTotalPaise, 0);
  const discount = Math.min(discountPaise, subtotalPaise);
  const afterDiscount = subtotalPaise - discount;
  const shippingPaise = shipping.freeThresholdPaise != null && afterDiscount >= shipping.freeThresholdPaise ? 0 : shipping.flatFeePaise;

  // Prices are treated as tax-inclusive; GST is only reported, never added on top.
  let taxPaise: number | null = null;
  if (lines.length > 0 && lines.every((l) => l.gstRateBps != null)) {
    const ratio = subtotalPaise === 0 ? 0 : afterDiscount / subtotalPaise;
    taxPaise = lines.reduce((s, l) => {
      const net = l.lineTotalPaise * ratio;
      return s + Math.round((net * l.gstRateBps!) / (10_000 + l.gstRateBps!));
    }, 0);
  }

  return { subtotalPaise, discountPaise: discount, shippingPaise, totalPaise: afterDiscount + shippingPaise, taxPaise };
}
