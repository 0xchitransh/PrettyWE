import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { confirmPayment, placeOrder, reconcile, releaseExpiredReservations, retryPayment, verifyCheckoutPayment } from "@/server/services/checkout";
import { handleRazorpayEvent } from "@/server/services/webhooks";
import { checkoutInput, resetDatabase, stockOf } from "../support/db";
import { fakeGateway } from "../support/fake-gateway";

const TOP_M = "PW-004-IVO-M"; // Puff Sleeve Poplin Top, Ivory / M, ₹699, stock 12

let fake: ReturnType<typeof fakeGateway>;
beforeEach(async () => {
  await resetDatabase();
  fake = fakeGateway();
});

async function place(items = [{ sku: TOP_M, quantity: 1 }], overrides = {}) {
  const r = await placeOrder(checkoutInput(items, overrides), { gateway: fake.gateway });
  if (!r.ok) throw new Error(`placeOrder failed: ${r.code} ${r.message}`);
  return r.payment;
}

function webhookBody(event: string, payment: ReturnType<typeof fake.pay>) {
  return JSON.stringify({
    event,
    payload: { payment: { entity: { id: payment.id, order_id: payment.orderId, status: payment.status, amount: payment.amountPaise, currency: "INR", method: "upi" } } },
  });
}

describe("placing an order", () => {
  it("prices on the server, adds shipping below the threshold, and reserves stock", async () => {
    const p = await place([{ sku: TOP_M, quantity: 1 }]);
    const order = await db.order.findUniqueOrThrow({ where: { id: p.orderId } });
    expect(order.subtotalPaise).toBe(69900);
    expect(order.shippingPaise).toBe(7900);
    expect(order.totalPaise).toBe(77800);
    expect(p.razorpay.amount).toBe(77800);
    expect(order.status).toBe("pending_payment");
    expect(await stockOf(TOP_M)).toEqual({ onHand: 12, reserved: 1 });
  });

  it("ships free at or above the threshold", async () => {
    const p = await place([{ sku: TOP_M, quantity: 2 }]); // ₹1,398
    const order = await db.order.findUniqueOrThrow({ where: { id: p.orderId } });
    expect(order.shippingPaise).toBe(0);
    expect(order.totalPaise).toBe(139800);
  });

  it("treats a repeated click with the same checkout key as the same order", async () => {
    const input = checkoutInput([{ sku: TOP_M, quantity: 1 }]);
    const [a, b] = await Promise.all([placeOrder(input, { gateway: fake.gateway }), placeOrder(input, { gateway: fake.gateway })]);
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) expect(a.payment.orderId).toBe(b.payment.orderId);
    expect(await db.order.count()).toBe(1);
    expect((await stockOf(TOP_M)).reserved).toBe(1);
  });

  it("never sells the last unit twice, even to simultaneous buyers", async () => {
    await db.variant.update({ where: { sku: TOP_M }, data: { stockOnHand: 1 } });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => placeOrder(checkoutInput([{ sku: TOP_M, quantity: 1 }]), { gateway: fake.gateway })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === "out_of_stock")).toHaveLength(4);
    expect(await stockOf(TOP_M)).toEqual({ onHand: 1, reserved: 1 });
  });

  it("rejects sold-out items and releases stock if the payment provider is down", async () => {
    const soldOut = await db.variant.findFirstOrThrow({ where: { stockOnHand: 0 } });
    const r = await placeOrder(checkoutInput([{ sku: soldOut.sku, quantity: 1 }]), { gateway: fake.gateway });
    expect(r.ok).toBe(false);

    fake.setFailCreate(true);
    const down = await placeOrder(checkoutInput([{ sku: TOP_M, quantity: 1 }]), { gateway: fake.gateway });
    expect(down.ok === false && down.code).toBe("payment_unavailable");
    expect((await stockOf(TOP_M)).reserved).toBe(0);
    expect((await db.order.findFirstOrThrow()).status).toBe("cancelled");
  });
});

describe("paying", () => {
  it("confirms after a verified signature and decrements stock exactly once", async () => {
    const p = await place();
    const pay = fake.pay(p.razorpay.orderId);
    const input = { orderId: p.orderId, razorpay_order_id: p.razorpay.orderId, razorpay_payment_id: pay.id, razorpay_signature: fake.sign(p.razorpay.orderId, pay.id) };
    const first = await verifyCheckoutPayment(input, fake.gateway);
    const second = await verifyCheckoutPayment(input, fake.gateway);
    expect(first).toEqual({ ok: true, status: "confirmed" });
    expect(second).toEqual({ ok: true, status: "already_confirmed" });
    expect(await stockOf(TOP_M)).toEqual({ onHand: 11, reserved: 0 });
    expect((await db.order.findUniqueOrThrow({ where: { id: p.orderId } })).status).toBe("confirmed");
  });

  it("rejects a forged signature (a browser redirect alone never marks an order paid)", async () => {
    const p = await place();
    const pay = fake.pay(p.razorpay.orderId);
    const r = await verifyCheckoutPayment(
      { orderId: p.orderId, razorpay_order_id: p.razorpay.orderId, razorpay_payment_id: pay.id, razorpay_signature: "00".repeat(32) },
      fake.gateway,
    );
    expect(r.ok === false && r.code).toBe("bad_signature");
    expect((await db.order.findUniqueOrThrow({ where: { id: p.orderId } })).status).toBe("pending_payment");
  });

  it("rejects a payment whose amount doesn't match the order", async () => {
    const p = await place();
    const pay = fake.pay(p.razorpay.orderId, "captured", 100);
    const r = await confirmPayment(pay, "WEBHOOK", fake.gateway);
    expect(r.ok === false && r.code).toBe("payment_mismatch");
  });

  it("handles a duplicate webhook without duplicating anything", async () => {
    const p = await place();
    const pay = fake.pay(p.razorpay.orderId);
    const body = webhookBody("payment.captured", pay);
    const a = await handleRazorpayEvent(body, "evt_1", fake.gateway);
    const b = await handleRazorpayEvent(body, "evt_1", fake.gateway);
    const c = await handleRazorpayEvent(webhookBody("order.paid", pay), "evt_2", fake.gateway);
    expect(a.status).toBe(200);
    expect(b.body).toMatchObject({ duplicate: true });
    expect(c.status).toBe(200);
    expect(await stockOf(TOP_M)).toEqual({ onHand: 11, reserved: 0 });
    expect(await db.orderEvent.count({ where: { orderId: p.orderId, toStatus: "confirmed", fromStatus: "pending_payment" } })).toBe(1);
  });

  it("confirms via webhook when the customer closed the browser after paying", async () => {
    const p = await place();
    const pay = fake.pay(p.razorpay.orderId);
    await handleRazorpayEvent(webhookBody("payment.captured", pay), "evt_closed", fake.gateway);
    expect((await db.order.findUniqueOrThrow({ where: { id: p.orderId } })).status).toBe("confirmed");
  });

  it("reconciliation confirms a captured payment when both browser and webhook were missed", async () => {
    const p = await place();
    fake.pay(p.razorpay.orderId);
    await db.payment.updateMany({ data: { createdAt: new Date(Date.now() - 10 * 60_000) } });
    const r = await reconcile(fake.gateway);
    expect(r.confirmed).toBe(1);
    expect((await db.order.findUniqueOrThrow({ where: { id: p.orderId } })).status).toBe("confirmed");
  });

  it("supports a failed payment followed by a successful retry", async () => {
    const p = await place();
    const failed = fake.pay(p.razorpay.orderId, "failed");
    await handleRazorpayEvent(webhookBody("payment.failed", failed), "evt_fail", fake.gateway);
    expect((await db.order.findUniqueOrThrow({ where: { id: p.orderId } })).status).toBe("payment_failed");
    expect((await stockOf(TOP_M)).reserved).toBe(1); // still held for the retry

    const retry = await retryPayment(p.orderId, p.accessToken, undefined, fake.gateway);
    expect(retry.ok).toBe(true);
    if (!retry.ok) return;
    expect((await db.order.findUniqueOrThrow({ where: { id: p.orderId } })).status).toBe("pending_payment");

    const ok = fake.pay(p.razorpay.orderId);
    const r = await verifyCheckoutPayment(
      { orderId: p.orderId, razorpay_order_id: p.razorpay.orderId, razorpay_payment_id: ok.id, razorpay_signature: fake.sign(p.razorpay.orderId, ok.id) },
      fake.gateway,
    );
    expect(r).toEqual({ ok: true, status: "confirmed" });
    expect(await stockOf(TOP_M)).toEqual({ onHand: 11, reserved: 0 });
  });
});

describe("reservation expiry and late payments", () => {
  const later = () => new Date(Date.now() + 16 * 60_000);

  it("releases stock when the payment window passes", async () => {
    const p = await place();
    expect(await releaseExpiredReservations({ now: later() })).toBe(1);
    expect(await stockOf(TOP_M)).toEqual({ onHand: 12, reserved: 0 });
    expect((await db.order.findUniqueOrThrow({ where: { id: p.orderId } })).status).toBe("cancelled");
  });

  it("accepts a late payment if stock is still available", async () => {
    const p = await place();
    await releaseExpiredReservations({ now: later() });
    const r = await confirmPayment(fake.pay(p.razorpay.orderId), "WEBHOOK", fake.gateway);
    expect(r).toEqual({ ok: true, status: "confirmed" });
    expect(await stockOf(TOP_M)).toEqual({ onHand: 11, reserved: 0 });
  });

  it("refunds a late payment if the item sold out meanwhile", async () => {
    await db.variant.update({ where: { sku: TOP_M }, data: { stockOnHand: 1 } });
    const first = await place();
    await releaseExpiredReservations({ now: later() });
    const second = await place(); // takes the last unit
    const r = await confirmPayment(fake.pay(first.razorpay.orderId), "WEBHOOK", fake.gateway);
    expect(r).toEqual({ ok: true, status: "refunded_late_payment" });
    expect(fake.refunds).toHaveLength(1);
    expect((await db.order.findUniqueOrThrow({ where: { id: first.orderId } })).status).toBe("refunded");
    expect((await db.order.findUniqueOrThrow({ where: { id: second.orderId } })).status).toBe("pending_payment");
    expect(await stockOf(TOP_M)).toEqual({ onHand: 1, reserved: 1 });
  });
});

describe("coupons", () => {
  async function coupon(data: Partial<Parameters<typeof db.coupon.create>[0]["data"]> = {}) {
    return db.coupon.create({
      data: { code: "PRETTY10", description: "10% off", type: "PERCENT", value: 1000, startsAt: new Date(Date.now() - 60_000), ...data },
    });
  }

  it("applies the discount on the server", async () => {
    await coupon();
    const p = await place([{ sku: TOP_M, quantity: 2 }], { couponCode: "PRETTY10" });
    const o = await db.order.findUniqueOrThrow({ where: { id: p.orderId } });
    expect(o.discountPaise).toBe(13980);
    expect(o.totalPaise).toBe(139800 - 13980 + 0); // still ≥ ₹999 after discount, so free shipping
  });

  it("enforces the total usage limit", async () => {
    await coupon({ usageLimit: 1 });
    await place([{ sku: TOP_M, quantity: 1 }], { couponCode: "PRETTY10" });
    const r = await placeOrder(checkoutInput([{ sku: TOP_M, quantity: 1 }], { couponCode: "PRETTY10", contact: { fullName: "B", email: "b@example.com", phone: "9876500000" } }), { gateway: fake.gateway });
    expect(r.ok === false && r.code).toBe("coupon_invalid");
  });

  it("enforces the per-customer limit, minimum order and expiry", async () => {
    await coupon({ perCustomerLimit: 1, minOrderPaise: 50000 });
    await place([{ sku: TOP_M, quantity: 1 }], { couponCode: "PRETTY10" });
    const again = await placeOrder(checkoutInput([{ sku: TOP_M, quantity: 1 }], { couponCode: "PRETTY10" }), { gateway: fake.gateway });
    expect(again.ok === false && again.message).toMatch(/already used/);

    await db.coupon.create({ data: { code: "OLD", description: "old", type: "FLAT", value: 5000, startsAt: new Date("2025-01-01"), endsAt: new Date("2025-02-01") } });
    const expired = await placeOrder(checkoutInput([{ sku: TOP_M, quantity: 1 }], { couponCode: "OLD" }), { gateway: fake.gateway });
    expect(expired.ok === false && expired.message).toMatch(/expired/);
  });

  it("gives the coupon use back when an unpaid order expires", async () => {
    const c = await coupon({ usageLimit: 1 });
    await place([{ sku: TOP_M, quantity: 1 }], { couponCode: "PRETTY10" });
    expect((await db.coupon.findUniqueOrThrow({ where: { id: c.id } })).usedCount).toBe(1);
    await releaseExpiredReservations({ now: new Date(Date.now() + 16 * 60_000) });
    expect((await db.coupon.findUniqueOrThrow({ where: { id: c.id } })).usedCount).toBe(0);
  });
});

describe("webhook signature helper", () => {
  it("is what the route checks against the raw body", async () => {
    const { verifyWebhookSignature } = await import("@/server/payments/signatures");
    const body = '{"event":"payment.captured"}';
    const sig = createHmac("sha256", "whsec").update(body).digest("hex");
    expect(verifyWebhookSignature(body, sig, "whsec")).toBe(true);
    expect(verifyWebhookSignature(body + " ", sig, "whsec")).toBe(false);
    expect(verifyWebhookSignature(body, "not-hex", "whsec")).toBe(false);
  });
});
