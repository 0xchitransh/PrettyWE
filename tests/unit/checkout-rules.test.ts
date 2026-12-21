import { describe, expect, it } from "vitest";
import { canTransition, ORDER_TRANSITIONS } from "@/server/services/order-state";
import { checkCoupon, computeTotals, type CouponRule } from "@/server/services/pricing";
import { verifyPaymentSignature } from "@/server/payments/signatures";
import { contactSchema } from "@/lib/checkout-schema";
import { createHmac } from "node:crypto";

const rule = (over: Partial<CouponRule> = {}): CouponRule => ({
  code: "X",
  type: "PERCENT",
  value: 1000,
  minOrderPaise: 0,
  maxDiscountPaise: null,
  startsAt: new Date("2026-01-01"),
  endsAt: null,
  usageLimit: null,
  usedCount: 0,
  perCustomerLimit: null,
  isActive: true,
  ...over,
});
const now = new Date("2026-12-21");

describe("order state machine", () => {
  it("allows the happy path and rejects skipping steps", () => {
    expect(canTransition("pending_payment", "confirmed")).toBe(true);
    expect(canTransition("confirmed", "packed")).toBe(true);
    expect(canTransition("pending_payment", "shipped")).toBe(false);
    expect(canTransition("delivered", "pending_payment")).toBe(false);
    expect(ORDER_TRANSITIONS.refunded).toEqual([]);
  });
});

describe("coupon rules", () => {
  it("caps percentage discounts", () => {
    expect(checkCoupon(rule({ maxDiscountPaise: 5000 }), 100000, 0, now)).toEqual({ ok: true, discountPaise: 5000 });
  });
  it("never discounts more than the subtotal", () => {
    expect(checkCoupon(rule({ type: "FLAT", value: 999999 }), 50000, 0, now)).toEqual({ ok: true, discountPaise: 50000 });
  });
  it("rejects inactive, early, expired, below-minimum and used-up codes", () => {
    expect(checkCoupon(rule({ isActive: false }), 1, 0, now).ok).toBe(false);
    expect(checkCoupon(rule({ startsAt: new Date("2027-01-01") }), 1, 0, now).ok).toBe(false);
    expect(checkCoupon(rule({ endsAt: new Date("2026-12-01") }), 1, 0, now).ok).toBe(false);
    expect(checkCoupon(rule({ minOrderPaise: 100000 }), 99999, 0, now).ok).toBe(false);
    expect(checkCoupon(rule({ usageLimit: 3, usedCount: 3 }), 1, 0, now).ok).toBe(false);
    expect(checkCoupon(rule({ perCustomerLimit: 1 }), 1, 1, now).ok).toBe(false);
  });
});

describe("totals", () => {
  const ship = { flatFeePaise: 7900, freeThresholdPaise: 99900 };
  it("adds shipping below the threshold, after discount", () => {
    expect(computeTotals([{ lineTotalPaise: 100000, gstRateBps: null }], 2000, ship)).toMatchObject({ shippingPaise: 7900, totalPaise: 105900, taxPaise: null });
  });
  it("reports included GST only when every line has a rate", () => {
    const t = computeTotals([{ lineTotalPaise: 112000, gstRateBps: 1200 }], 0, ship);
    expect(t.taxPaise).toBe(12000);
    expect(t.totalPaise).toBe(112000);
  });
});

describe("payment signature", () => {
  it("accepts Razorpay's HMAC and rejects anything else", () => {
    const sig = createHmac("sha256", "secret").update("order_1|pay_1").digest("hex");
    expect(verifyPaymentSignature("order_1", "pay_1", sig, "secret")).toBe(true);
    expect(verifyPaymentSignature("order_1", "pay_2", sig, "secret")).toBe(false);
    expect(verifyPaymentSignature("order_1", "pay_1", sig, "other")).toBe(false);
  });
});

describe("contact validation", () => {
  it("normalises Indian mobile numbers", () => {
    expect(contactSchema.parse({ fullName: "Asha", email: "A@Example.com", phone: "+91 98765-43210" })).toEqual({ fullName: "Asha", email: "a@example.com", phone: "9876543210" });
    expect(contactSchema.safeParse({ fullName: "Asha", email: "a@example.com", phone: "12345" }).success).toBe(false);
  });
});
