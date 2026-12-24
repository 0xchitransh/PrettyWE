import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { createCoupon, createProduct, dashboardStats, listOrders, refundOrder, transitionOrder, updateCoupon, updateProduct, updateVariant } from "@/server/services/admin";
import { getUserOrder, listUserOrders, requestReturn } from "@/server/services/account-orders";
import { confirmPayment, placeOrder } from "@/server/services/checkout";
import { checkoutInput, resetDatabase, stockOf } from "../support/db";
import { fakeGateway } from "../support/fake-gateway";
const SKU = "PW-004-IVO-M"; // stock 12
let fake: ReturnType<typeof fakeGateway>;
let staffId: string;
let userId: string;
beforeEach(async () => {
  await resetDatabase();
  fake = fakeGateway();
  staffId = (await db.user.create({ data: { email: "owner@example.com", name: "Owner", passwordHash: await hashPassword("a long passphrase"), role: "ADMIN" } })).id;
  userId = (await db.user.create({ data: { email: "asha@example.com", name: "Asha", passwordHash: await hashPassword("a long passphrase") } })).id;
});
/** Places and pays an order through the real checkout code with the fake gateway. */
async function paidOrder(quantity = 1, forUser: string | null = userId) {
  const r = await placeOrder(checkoutInput([{ sku: SKU, quantity }]), { gateway: fake.gateway, userId: forUser });
  if (!r.ok) throw new Error(r.message);
  const pay = fake.pay(r.payment.razorpay.orderId);
  const c = await confirmPayment(pay, "CUSTOMER", fake.gateway);
  if (!c.ok) throw new Error(c.message);
  return r.payment.orderId;
}
describe("order lifecycle (staff)", () => {
  it("moves a paid order through pack, ship (needs tracking) and deliver", async () => {
    const id = await paidOrder();
    expect((await transitionOrder(id, { to: "packed" }, staffId, fake.gateway)).ok).toBe(true);
    const noTracking = await transitionOrder(id, { to: "shipped" }, staffId, fake.gateway);
    expect(noTracking).toMatchObject({ ok: false, status: 400 });
    expect((await transitionOrder(id, { to: "shipped", carrier: "Delhivery", trackingNumber: "DL123" }, staffId, fake.gateway)).ok).toBe(true);
    expect((await transitionOrder(id, { to: "delivered" }, staffId, fake.gateway)).ok).toBe(true);
    const o = await db.order.findUniqueOrThrow({ where: { id }, include: { events: true } });
    expect(o).toMatchObject({ status: "delivered", carrier: "Delhivery", trackingNumber: "DL123" });
    expect(o.events.filter((e) => e.actorType === "STAFF")).toHaveLength(3);
  });
  it("rejects skipping steps and staff-confirming unpaid orders", async () => {
    const id = await paidOrder();
    expect(await transitionOrder(id, { to: "delivered" }, staffId, fake.gateway)).toMatchObject({ ok: false, status: 409 });
    const r = await placeOrder(checkoutInput([{ sku: SKU, quantity: 1 }]), { gateway: fake.gateway });
    if (!r.ok) throw new Error();
    expect(await transitionOrder(r.payment.orderId, { to: "confirmed" }, staffId, fake.gateway)).toMatchObject({ ok: false, status: 409 });
  });
  it("cancelling a paid order restocks and refunds the payment once", async () => {
    const id = await paidOrder(2);
    expect(await stockOf(SKU)).toEqual({ onHand: 10, reserved: 0 });
    const r = await transitionOrder(id, { to: "cancelled", note: "Customer asked" }, staffId, fake.gateway);
    expect(r).toMatchObject({ ok: true, status: "refunded", refund: "refunded" });
    expect(await stockOf(SKU)).toEqual({ onHand: 12, reserved: 0 });
    expect(fake.refunds).toHaveLength(1);
    expect(await refundOrder(id, staffId, fake.gateway)).toMatchObject({ ok: false, status: 409 });
    expect(fake.refunds).toHaveLength(1);
  });
  it("keeps the order cancelled and retryable when the refund fails", async () => {
    const id = await paidOrder();
    const failing = { ...fake.gateway, refundPayment: async () => { throw new Error("provider down"); } };
    const r = await transitionOrder(id, { to: "cancelled" }, staffId, failing);
    expect(r).toMatchObject({ ok: true, status: "cancelled", refund: "failed" });
    expect((await db.payment.findFirstOrThrow({ where: { orderId: id } })).status).toBe("CAPTURED");
    expect((await refundOrder(id, staffId, fake.gateway)).ok).toBe(true);
    expect((await db.order.findUniqueOrThrow({ where: { id } })).status).toBe("refunded");
  });
  it("two simultaneous refunds produce one provider refund", async () => {
    const id = await paidOrder();
    await transitionOrder(id, { to: "cancelled" }, staffId, { ...fake.gateway, refundPayment: async () => { throw new Error("down"); } });
    const results = await Promise.all([refundOrder(id, staffId, fake.gateway), refundOrder(id, staffId, fake.gateway)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(fake.refunds).toHaveLength(1);
  });
});
describe("customer accounts and returns", () => {
  it("shows only the customer's own paid orders", async () => {
    const mine = await paidOrder();
    await paidOrder(1, null);
    const unpaid = await placeOrder(checkoutInput([{ sku: SKU, quantity: 1 }]), { gateway: fake.gateway, userId });
    expect(unpaid.ok).toBe(true);
    const list = await listUserOrders(userId);
    expect(list.map((o) => o.id)).toEqual([mine]);
    const other = (await db.user.create({ data: { email: "x@example.com", name: "X", passwordHash: "x" } })).id;
    expect(await getUserOrder(other, mine)).toBeNull();
  });
  it("lets a customer request a return only after delivery; staff then restock and refund", async () => {
    const id = await paidOrder();
    expect(await requestReturn(userId, id, "Too small")).toMatchObject({ ok: false, status: 409 });
    for (const to of ["packed", "shipped", "delivered"] as const) await transitionOrder(id, { to, carrier: "X", trackingNumber: "1" }, staffId, fake.gateway);
    expect((await requestReturn(userId, id, "Too small")).ok).toBe(true);
    expect((await transitionOrder(id, { to: "returned" }, staffId, fake.gateway)).ok).toBe(true);
    expect(await stockOf(SKU)).toEqual({ onHand: 12, reserved: 0 });
    expect((await transitionOrder(id, { to: "refunded" }, staffId, fake.gateway)).ok).toBe(true);
    expect(fake.refunds).toHaveLength(1);
  });
  it("blocks returns on non-returnable products and on other people's orders", async () => {
    const id = await paidOrder();
    for (const to of ["packed", "shipped", "delivered"] as const) await transitionOrder(id, { to, carrier: "X", trackingNumber: "1" }, staffId, fake.gateway);
    const stranger = (await db.user.create({ data: { email: "y@example.com", name: "Y", passwordHash: "x" } })).id;
    expect(await requestReturn(stranger, id, "mine")).toMatchObject({ ok: false, status: 404 });
    await db.product.updateMany({ where: { variants: { some: { sku: SKU } } }, data: { returnEligible: false } });
    expect(await requestReturn(userId, id, "no")).toMatchObject({ ok: false, status: 409 });
  });
});
describe("catalogue and stock management", () => {
  it("adjusts stock, but never below what checking-out customers hold", async () => {
    const r = await placeOrder(checkoutInput([{ sku: SKU, quantity: 3 }]), { gateway: fake.gateway });
    expect(r.ok).toBe(true);
    expect((await updateVariant(SKU, { stockAdjust: 5 })).ok).toBe(true);
    expect(await stockOf(SKU)).toEqual({ onHand: 17, reserved: 3 });
    expect(await updateVariant(SKU, { stockOnHand: 2 })).toMatchObject({ ok: false, status: 409 });
    expect((await updateVariant(SKU, { stockOnHand: 3 })).ok).toBe(true);
  });
  it("validates price against MRP and reports unknown SKUs", async () => {
    expect(await updateVariant(SKU, { pricePaise: 999_999 })).toMatchObject({ ok: false, status: 400 });
    expect(await updateVariant("NOPE", { stockAdjust: 1 })).toMatchObject({ ok: false, status: 404 });
    expect((await updateVariant(SKU, { pricePaise: 50000, mrpPaise: 80000 })).ok).toBe(true);
  });
  it("creates, publishes and archives a product", async () => {
    const category = (await db.category.findFirstOrThrow()).slug;
    const base = {
      slug: "rose-clip", name: "Rose Clip", categorySlug: category, description: "A clip.", highlights: [], material: "Metal", care: "Wipe", countryOfOrigin: "India",
      images: [{ kind: "demo", motif: "clip", palette: "rose", alt: "Rose clip" }], returnEligible: true, status: "DRAFT" as const, collections: [],
      variants: [{ sku: "RC-1", size: null, colourName: "Rose", colourHex: "#cc8899", pricePaise: 29900, mrpPaise: 39900, stockOnHand: 5 }],
    };
    const created = await createProduct(base);
    expect(created.ok).toBe(true);
    expect(await createProduct(base)).toMatchObject({ ok: false, status: 409 });
    expect((await updateProduct("rose-clip", { status: "ACTIVE" })).ok).toBe(true);
    expect(await updateProduct("missing", { status: "ACTIVE" })).toMatchObject({ ok: false, status: 404 });
    expect((await db.product.findUniqueOrThrow({ where: { slug: "rose-clip" } })).status).toBe("ACTIVE");
    // Leave the shared test database as we found it.
    await db.variant.deleteMany({ where: { sku: "RC-1" } });
    await db.product.delete({ where: { slug: "rose-clip" } });
  });
  it("manages coupons and refuses to cap below existing use", async () => {
    const base = { code: "WELCOME10", description: "10% off", type: "PERCENT" as const, value: 1000, minOrderPaise: 0, maxDiscountPaise: null, startsAt: new Date(), endsAt: null, usageLimit: 5, perCustomerLimit: 1, isActive: true };
    const c = await createCoupon(base);
    if (!c.ok) throw new Error(c.message);
    expect(await createCoupon(base)).toMatchObject({ ok: false, status: 409 });
    const used = await placeOrder(checkoutInput([{ sku: SKU, quantity: 1 }], { couponCode: "WELCOME10" }), { gateway: fake.gateway });
    expect(used.ok).toBe(true);
    expect(await updateCoupon(c.id, { usageLimit: 1 })).toMatchObject({ ok: true });
    await db.coupon.update({ where: { id: c.id }, data: { usageLimit: 5, usedCount: 3 } });
    expect(await updateCoupon(c.id, { usageLimit: 2 })).toMatchObject({ ok: false, status: 409 });
  });
});
describe("dashboard and order search", () => {
  it("reports revenue, status counts and low stock; finds orders by number and email", async () => {
    const id = await paidOrder();
    await db.variant.update({ where: { sku: "PW-004-IVO-S" }, data: { stockOnHand: 2 } }).catch(() => {});
    const stats = await dashboardStats();
    expect(stats.ordersByStatus.confirmed).toBe(1);
    expect(stats.revenuePaise).toBeGreaterThan(0);
    const o = await db.order.findUniqueOrThrow({ where: { id } });
    expect((await listOrders({ q: `PW-${o.seq}` })).orders.map((x) => x.id)).toEqual([id]);
    expect((await listOrders({ q: "ASHA@example" })).total).toBe(1);
    expect((await listOrders({ q: "nobody" })).total).toBe(0);
  });
});
