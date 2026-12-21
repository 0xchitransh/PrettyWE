import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import type { CatalogImage } from "@/lib/catalog-types";
import type { CheckoutData } from "@/lib/checkout-schema";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { sendOrderConfirmation } from "@/server/email";
import { razorpayGateway, type PaymentGateway, type ProviderPayment } from "@/server/payments/gateway";
import { verifyPaymentSignature } from "@/server/payments/signatures";
import { CATALOG_TAG, priceLines, type PricedLine } from "./catalog";
import { assertTransition, orderNumber } from "./order-state";
import { checkCoupon, computeTotals, type Totals } from "./pricing";
import { checkPincode, shippingRule } from "./shipping";

/**
 * Checkout, stock reservation and payment confirmation.
 *
 * Invariants:
 * - Prices, discounts, shipping and totals are computed here, never taken from the browser.
 * - Stock is reserved with a conditional UPDATE, so two buyers can never both get the last unit
 *   (and a CHECK constraint backs this up in the database).
 * - An order is only marked paid after the payment is confirmed with Razorpay's API
 *   (from a verified checkout signature or a verified webhook). confirmPayment is idempotent.
 */

export const RESERVATION_MINUTES = 15;
type Tx = Prisma.TransactionClient;

export type CheckoutError =
  | "checkout_closed"
  | "cart_changed"
  | "out_of_stock"
  | "not_serviceable"
  | "coupon_invalid"
  | "payment_unavailable"
  | "not_found"
  | "bad_signature"
  | "payment_mismatch"
  | "payment_failed"
  | "expired";

export type Fail = { ok: false; code: CheckoutError; message: string; lines?: PricedLine[] };

export interface PaymentPayload {
  orderId: string;
  number: string;
  accessToken: string;
  totalPaise: number;
  razorpay: { keyId: string; orderId: string; amount: number; currency: "INR"; name: string; description: string; prefill: { name: string; email: string; contact: string } };
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const newToken = () => randomBytes(24).toString("base64url");

function invalidateCatalog() {
  try {
    revalidateTag(CATALOG_TAG, "max");
  } catch {
    // Outside a Next.js request (tests, scripts) there is no cache to invalidate.
  }
}

function mergeItems(items: { sku: string; quantity: number }[]) {
  const m = new Map<string, number>();
  for (const i of items) m.set(i.sku, Math.min(10, (m.get(i.sku) ?? 0) + i.quantity));
  return [...m].map(([sku, quantity]) => ({ sku, quantity }));
}

class StockError extends Error {
  constructor(readonly sku: string) {
    super(`Not enough stock for ${sku}`);
  }
}
class CouponExhaustedError extends Error {}

async function logEvent(tx: Tx, orderId: string, from: OrderStatus | null, to: OrderStatus, actorType: "SYSTEM" | "CUSTOMER" | "WEBHOOK", note?: string) {
  await tx.orderEvent.create({ data: { orderId, fromStatus: from, toStatus: to, actorType, note } });
}

async function lockOrder(tx: Tx, orderId: string) {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
  return tx.order.findUnique({ where: { id: orderId }, include: { items: true, reservations: true, couponRedemption: true } });
}

// ------------------------------------------------------------ Quote

export interface Quote {
  lines: PricedLine[];
  totals: Totals;
  coupon: { code: string; discountPaise: number } | null;
  couponError: string | null;
  freeShippingThresholdPaise: number | null;
}

/** Prices a cart for display at checkout (no reservation). */
export async function quote(items: { sku: string; quantity: number }[], couponCode: string, email: string): Promise<{ ok: true; quote: Quote } | Fail> {
  const rule = shippingRule();
  if (!rule) return { ok: false, code: "checkout_closed", message: "Checkout isn't open yet: shipping charges haven't been set." };
  const lines = await priceLines(mergeItems(items));
  const subtotal = lines.reduce((s, l) => s + l.lineTotalPaise, 0);
  let discount = 0;
  let coupon: Quote["coupon"] = null;
  let couponError: string | null = null;
  if (couponCode) {
    const c = await db.coupon.findUnique({ where: { code: couponCode } });
    if (!c) couponError = "This code isn't valid.";
    else {
      const uses = email ? await db.couponRedemption.count({ where: { couponId: c.id, email } }) : 0;
      const check = checkCoupon(c, subtotal, uses, new Date());
      if (check.ok) {
        discount = check.discountPaise;
        coupon = { code: c.code, discountPaise: discount };
      } else couponError = check.message;
    }
  }
  return { ok: true, quote: { lines, totals: computeTotals(lines, discount, rule), coupon, couponError, freeShippingThresholdPaise: rule.freeThresholdPaise } };
}

// ------------------------------------------------------------ Place order

function payloadFor(
  gateway: PaymentGateway,
  order: { id: string; seq: number; totalPaise: number; fullName: string; email: string; phone: string },
  providerOrderId: string,
  accessToken: string,
): PaymentPayload {
  const number = orderNumber(order.seq);
  return {
    orderId: order.id,
    number,
    accessToken,
    totalPaise: order.totalPaise,
    razorpay: {
      keyId: gateway.publicKeyId(),
      orderId: providerOrderId,
      amount: order.totalPaise,
      currency: "INR",
      name: site.name,
      description: `Order ${number}`,
      prefill: { name: order.fullName, email: order.email, contact: order.phone },
    },
  };
}

/** Re-issues the payment payload for an unpaid order (retry, or a repeated click). */
async function resumeOrder(orderId: string, gateway: PaymentGateway): Promise<{ ok: true; payment: PaymentPayload } | Fail> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!order) return { ok: false, code: "not_found", message: "We couldn't find that order." };
  if (order.status !== "pending_payment" && order.status !== "payment_failed") {
    return { ok: false, code: "expired", message: order.status === "confirmed" ? "This order is already paid." : "This checkout has ended. Please start again from your bag." };
  }
  if (order.reservationExpiresAt < new Date()) return { ok: false, code: "expired", message: "Your reserved items were released. Please check out again." };
  const payment = order.payments[0];
  if (!payment) return { ok: false, code: "payment_unavailable", message: "Payment couldn't be started. Please try again." };
  const token = newToken();
  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { accessTokenHash: sha256(token), ...(order.status === "payment_failed" ? { status: "pending_payment" } : {}) } });
    if (order.status === "payment_failed") await logEvent(tx, order.id, "payment_failed", "pending_payment", "CUSTOMER", "Payment retried");
  });
  return { ok: true, payment: payloadFor(gateway, order, payment.providerOrderId, token) };
}

export async function placeOrder(
  input: CheckoutData,
  opts: { userId?: string | null; gateway?: PaymentGateway; now?: Date } = {},
): Promise<{ ok: true; payment: PaymentPayload } | Fail> {
  const gateway = opts.gateway ?? razorpayGateway;
  const now = opts.now ?? new Date();
  const rule = shippingRule();
  if (!rule) return { ok: false, code: "checkout_closed", message: "Checkout isn't open yet: shipping charges haven't been set." };
  if (!gateway.isConfigured()) return { ok: false, code: "checkout_closed", message: "Online payments aren't set up yet, so we can't take orders." };

  const existing = await db.order.findUnique({ where: { checkoutKey: input.checkoutKey }, select: { id: true } });
  if (existing) return resumeOrder(existing.id, gateway);

  await releaseExpiredReservations({ now });

  const pin = await checkPincode(input.address.pincode);
  if (!pin.serviceable) {
    return { ok: false, code: "not_serviceable", message: pin.reason === "invalid" ? "Please enter a valid pincode." : "Sorry, we don't deliver to this pincode yet." };
  }

  const items = mergeItems(input.items);
  const lines = await priceLines(items);
  if (lines.length !== items.length) return { ok: false, code: "cart_changed", message: "Some items in your bag are no longer available.", lines };
  if (lines.some((l) => l.issue)) return { ok: false, code: "out_of_stock", message: "Some items have sold out or have fewer left. Please review your bag.", lines };

  const subtotal = lines.reduce((s, l) => s + l.lineTotalPaise, 0);
  let discount = 0;
  let couponId: string | null = null;
  if (input.couponCode) {
    const c = await db.coupon.findUnique({ where: { code: input.couponCode } });
    if (!c) return { ok: false, code: "coupon_invalid", message: "This code isn't valid." };
    const uses = await db.couponRedemption.count({ where: { couponId: c.id, email: input.contact.email } });
    const check = checkCoupon(c, subtotal, uses, now);
    if (!check.ok) return { ok: false, code: "coupon_invalid", message: check.message };
    discount = check.discountPaise;
    couponId = c.id;
  }
  const totals = computeTotals(lines, discount, rule);
  if (totals.totalPaise < 100) return { ok: false, code: "payment_unavailable", message: "The order total must be at least ₹1." };

  const token = newToken();
  const expiresAt = new Date(now.getTime() + RESERVATION_MINUTES * 60_000);

  let order: { id: string; seq: number; totalPaise: number; fullName: string; email: string; phone: string };
  try {
    order = await db.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          email: input.contact.email,
          phone: input.contact.phone,
          fullName: input.contact.fullName,
          userId: opts.userId ?? null,
          paymentMethod: "RAZORPAY",
          subtotalPaise: totals.subtotalPaise,
          discountPaise: totals.discountPaise,
          shippingPaise: totals.shippingPaise,
          taxPaise: totals.taxPaise,
          totalPaise: totals.totalPaise,
          shippingAddress: { fullName: input.contact.fullName, phone: input.contact.phone, ...input.address },
          couponCode: couponId ? input.couponCode : null,
          checkoutKey: input.checkoutKey,
          accessTokenHash: sha256(token),
          reservationExpiresAt: expiresAt,
          items: {
            create: lines.map((l) => ({
              variantId: l.variantId,
              sku: l.sku,
              productName: l.productName,
              productSlug: l.productSlug,
              variantLabel: l.variantLabel,
              image: l.image as object,
              unitPricePaise: l.unitPricePaise,
              mrpPaise: l.mrpPaise,
              quantity: l.quantity,
              lineTotalPaise: l.lineTotalPaise,
              hsnCode: l.hsnCode,
              gstRateBps: l.gstRateBps,
            })),
          },
        },
      });
      await logEvent(tx, created.id, null, "pending_payment", "CUSTOMER", "Order placed");

      // Atomic reservation: succeeds only while enough unreserved stock remains.
      for (const l of lines) {
        const n = await tx.$executeRaw`
          UPDATE "Variant" SET "stockReserved" = "stockReserved" + ${l.quantity}
          WHERE id = ${l.variantId} AND "isActive" = true AND "stockOnHand" - "stockReserved" >= ${l.quantity}`;
        if (n !== 1) throw new StockError(l.sku);
      }
      await tx.stockReservation.createMany({
        data: lines.map((l) => ({ orderId: created.id, variantId: l.variantId, quantity: l.quantity, expiresAt })),
      });

      if (couponId) {
        const n = await tx.$executeRaw`
          UPDATE "Coupon" SET "usedCount" = "usedCount" + 1
          WHERE id = ${couponId} AND "isActive" = true AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")`;
        if (n !== 1) throw new CouponExhaustedError();
        await tx.couponRedemption.create({ data: { couponId, orderId: created.id, email: input.contact.email } });
      }
      return created;
    });
  } catch (e) {
    if (e instanceof StockError) return { ok: false, code: "out_of_stock", message: "Sorry, someone just bought the last one. Please review your bag.", lines: await priceLines(items) };
    if (e instanceof CouponExhaustedError) return { ok: false, code: "coupon_invalid", message: "This code has just been fully redeemed." };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      // A parallel request with the same checkout key won the race.
      const dup = await db.order.findUnique({ where: { checkoutKey: input.checkoutKey }, select: { id: true } });
      if (dup) return resumeOrder(dup.id, gateway);
    }
    throw e;
  }

  let providerOrder: { id: string; amountPaise: number };
  try {
    providerOrder = await gateway.createOrder({ amountPaise: order.totalPaise, receipt: orderNumber(order.seq), orderId: order.id });
    if (providerOrder.amountPaise !== order.totalPaise) throw new Error("Provider order amount mismatch");
  } catch (e) {
    console.error("[checkout] could not create payment order", { orderId: order.id, error: e instanceof Error ? e.message : String(e) });
    await cancelUnpaidOrder(order.id, "Payment provider unavailable");
    return { ok: false, code: "payment_unavailable", message: "We couldn't start the payment. Nothing was charged. Please try again." };
  }
  await db.payment.create({ data: { orderId: order.id, providerOrderId: providerOrder.id, amountPaise: order.totalPaise } });
  invalidateCatalog();
  return { ok: true, payment: payloadFor(gateway, order, providerOrder.id, token) };
}

/**
 * Starts another payment attempt for an unpaid order. If the browser reports a
 * failed attempt, it is checked with Razorpay and recorded first.
 */
export async function retryPayment(orderId: string, accessToken: string, failedPaymentId?: string, gateway: PaymentGateway = razorpayGateway) {
  const order = await db.order.findUnique({ where: { id: orderId }, select: { accessTokenHash: true, payments: { select: { providerOrderId: true } } } });
  if (!order || order.accessTokenHash !== sha256(accessToken)) return { ok: false as const, code: "not_found" as const, message: "We couldn't find that order." };
  if (failedPaymentId) {
    try {
      const p = await gateway.fetchPayment(failedPaymentId);
      if (p.status === "failed" && order.payments.some((x) => x.providerOrderId === p.orderId)) await markPaymentFailed(p, "CUSTOMER");
    } catch {
      // Not critical: the payment.failed webhook records it too.
    }
  }
  return resumeOrder(orderId, gateway);
}

// ------------------------------------------------------ Release / cancel

async function releaseInTx(tx: Tx, orderId: string) {
  const reservations = await tx.stockReservation.findMany({ where: { orderId, status: "ACTIVE" } });
  for (const r of reservations) {
    await tx.$executeRaw`UPDATE "Variant" SET "stockReserved" = "stockReserved" - ${r.quantity} WHERE id = ${r.variantId}`;
  }
  await tx.stockReservation.updateMany({ where: { orderId, status: "ACTIVE" }, data: { status: "RELEASED" } });
  const redemption = await tx.couponRedemption.findUnique({ where: { orderId } });
  if (redemption) {
    await tx.couponRedemption.delete({ where: { orderId } });
    await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = "usedCount" - 1 WHERE id = ${redemption.couponId} AND "usedCount" > 0`;
  }
  return reservations.length;
}

async function cancelUnpaidOrder(orderId: string, note: string) {
  await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (!order || (order.status !== "pending_payment" && order.status !== "payment_failed")) return;
    await releaseInTx(tx, orderId);
    await tx.order.update({ where: { id: orderId }, data: { status: "cancelled" } });
    await logEvent(tx, orderId, order.status, "cancelled", "SYSTEM", note);
  });
  invalidateCatalog();
}

/** Releases stock held by unpaid checkouts whose payment window has passed. */
export async function releaseExpiredReservations({ now = new Date(), limit = 50 } = {}) {
  const stale = await db.order.findMany({
    where: { status: { in: ["pending_payment", "payment_failed"] }, reservationExpiresAt: { lt: now } },
    select: { id: true },
    take: limit,
  });
  for (const o of stale) await cancelUnpaidOrder(o.id, "Payment window expired; reserved stock released");
  return stale.length;
}

// --------------------------------------------------- Confirm / fail

export type ConfirmResult =
  | { ok: true; status: "confirmed" | "already_confirmed" | "refunded_late_payment" | "refunded_duplicate" }
  | Fail;

/**
 * Applies a captured payment to its order. Idempotent: replaying the same
 * payment (duplicate webhook, double verify) changes nothing.
 */
export async function confirmPayment(
  provider: ProviderPayment,
  source: "CUSTOMER" | "WEBHOOK" | "SYSTEM",
  gateway: PaymentGateway = razorpayGateway,
): Promise<ConfirmResult> {
  if (provider.status !== "captured" || !provider.orderId) return { ok: false, code: "payment_failed", message: "Payment is not captured." };
  const payment = await db.payment.findUnique({ where: { providerOrderId: provider.orderId } });
  if (!payment) return { ok: false, code: "not_found", message: "Unknown payment order." };
  if (provider.amountPaise !== payment.amountPaise || provider.currency !== "INR") {
    console.error("[checkout] payment amount mismatch", { paymentId: provider.id, orderId: payment.orderId });
    return { ok: false, code: "payment_mismatch", message: "Payment amount does not match the order." };
  }

  const outcome = await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, payment.orderId);
    if (!order) return { kind: "missing" as const };
    const fresh = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });

    if (fresh.providerPaymentId === provider.id && (fresh.status === "CAPTURED" || fresh.status === "REFUND_PENDING" || fresh.status === "REFUNDED")) {
      return { kind: "noop" as const };
    }
    if (order.status !== "pending_payment" && order.status !== "payment_failed" && order.status !== "cancelled") {
      // Already paid by another payment on the same order: refund this one.
      return { kind: "duplicate" as const, orderId: order.id };
    }

    if (order.status === "cancelled") {
      // Late payment: the reservation expired. Re-take stock only if it is still available.
      const items = await tx.orderItem.findMany({ where: { orderId: order.id }, orderBy: { variantId: "asc" } });
      let allAvailable = true;
      for (const i of items) {
        const rows = await tx.$queryRaw<{ available: number }[]>`
          SELECT "stockOnHand" - "stockReserved" AS available FROM "Variant" WHERE id = ${i.variantId} FOR UPDATE`;
        if (!rows[0] || Number(rows[0].available) < i.quantity) allAvailable = false;
      }
      if (!allAvailable) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "REFUND_PENDING", providerPaymentId: provider.id, method: provider.method } });
        await logEvent(tx, order.id, "cancelled", "cancelled", source, "Payment received after the reservation expired and the items sold out; refunding");
        return { kind: "late_refund" as const, orderId: order.id };
      }
      for (const i of items) {
        await tx.$executeRaw`UPDATE "Variant" SET "stockOnHand" = "stockOnHand" - ${i.quantity} WHERE id = ${i.variantId}`;
      }
      await tx.order.update({ where: { id: order.id }, data: { status: "confirmed", confirmedAt: new Date() } });
      await logEvent(tx, order.id, "cancelled", "confirmed", source, "Late payment accepted; stock was still available");
    } else {
      assertTransition(order.status, "confirmed");
      const active = order.reservations.filter((r) => r.status === "ACTIVE");
      for (const r of active) {
        await tx.$executeRaw`
          UPDATE "Variant" SET "stockOnHand" = "stockOnHand" - ${r.quantity}, "stockReserved" = "stockReserved" - ${r.quantity}
          WHERE id = ${r.variantId}`;
      }
      await tx.stockReservation.updateMany({ where: { orderId: order.id, status: "ACTIVE" }, data: { status: "CONSUMED" } });
      await tx.order.update({ where: { id: order.id }, data: { status: "confirmed", confirmedAt: new Date() } });
      await logEvent(tx, order.id, order.status, "confirmed", source, `Payment ${provider.id} captured`);
    }
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "CAPTURED", providerPaymentId: provider.id, method: provider.method, errorCode: null, errorDescription: null },
    });
    return { kind: "confirmed" as const, orderId: order.id };
  });

  if (outcome.kind === "missing") return { ok: false, code: "not_found", message: "Order not found." };
  if (outcome.kind === "noop") return { ok: true, status: "already_confirmed" };

  if (outcome.kind === "duplicate" || outcome.kind === "late_refund") {
    try {
      const refund = await gateway.refundPayment(provider.id, provider.amountPaise, outcome.kind === "duplicate" ? "duplicate_payment" : "late_payment_out_of_stock");
      if (outcome.kind === "late_refund") {
        await db.$transaction(async (tx) => {
          await tx.payment.update({ where: { id: payment.id }, data: { providerRefundId: refund.id } });
          await tx.order.update({ where: { id: outcome.orderId }, data: { status: "refunded" } });
          await logEvent(tx, outcome.orderId, "cancelled", "refunded", "SYSTEM", `Refund ${refund.id} initiated`);
        });
      } else {
        console.warn("[checkout] refunded duplicate payment", { orderId: outcome.orderId, paymentId: provider.id, refundId: refund.id });
      }
    } catch (e) {
      console.error("[checkout] REFUND FAILED, needs manual action", { orderId: outcome.orderId, paymentId: provider.id, error: e instanceof Error ? e.message : String(e) });
    }
    return { ok: true, status: outcome.kind === "duplicate" ? "refunded_duplicate" : "refunded_late_payment" };
  }

  invalidateCatalog();
  await notifyConfirmed(outcome.orderId);
  return { ok: true, status: "confirmed" };
}

async function notifyConfirmed(orderId: string) {
  const o = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!o) return;
  const result = await sendOrderConfirmation({
    to: o.email,
    fullName: o.fullName,
    number: orderNumber(o.seq),
    orderUrl: new URL(`/order/${o.id}`, site.url).toString(),
    items: o.items,
    subtotalPaise: o.subtotalPaise,
    discountPaise: o.discountPaise,
    shippingPaise: o.shippingPaise,
    totalPaise: o.totalPaise,
  });
  await db.orderEvent.create({
    data: { orderId, fromStatus: "confirmed", toStatus: "confirmed", actorType: "SYSTEM", note: result.sent ? "Confirmation email sent" : `Confirmation email NOT sent: ${result.reason}` },
  });
}

export async function markPaymentFailed(provider: ProviderPayment, source: "CUSTOMER" | "WEBHOOK") {
  if (!provider.orderId) return;
  const payment = await db.payment.findUnique({ where: { providerOrderId: provider.orderId } });
  if (!payment) return;
  await db.$transaction(async (tx) => {
    const order = await lockOrder(tx, payment.orderId);
    const fresh = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
    if (fresh.status === "CAPTURED" || fresh.status === "REFUND_PENDING" || fresh.status === "REFUNDED") return;
    await tx.payment.update({ where: { id: payment.id }, data: { status: "FAILED", errorCode: provider.errorCode, errorDescription: provider.errorDescription?.slice(0, 300) } });
    if (order && order.status === "pending_payment") {
      await tx.order.update({ where: { id: order.id }, data: { status: "payment_failed" } });
      await logEvent(tx, order.id, "pending_payment", "payment_failed", source, provider.errorCode ?? "Payment failed");
    }
  });
}

/** Called by the browser after Razorpay Checkout reports success. */
export async function verifyCheckoutPayment(
  input: { orderId: string; razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
  gateway: PaymentGateway = razorpayGateway,
): Promise<ConfirmResult> {
  const payment = await db.payment.findUnique({ where: { providerOrderId: input.razorpay_order_id } });
  if (!payment || payment.orderId !== input.orderId) return { ok: false, code: "not_found", message: "We couldn't match this payment to your order." };
  if (!verifyPaymentSignature(input.razorpay_order_id, input.razorpay_payment_id, input.razorpay_signature, gateway.keySecret())) {
    return { ok: false, code: "bad_signature", message: "We couldn't verify this payment." };
  }
  // The signature proves the browser didn't invent the IDs; Razorpay's API is the source of truth for status.
  let provider = await gateway.fetchPayment(input.razorpay_payment_id);
  if (provider.orderId !== input.razorpay_order_id) return { ok: false, code: "payment_mismatch", message: "Payment does not belong to this order." };
  if (provider.status === "authorized") provider = await gateway.capturePayment(provider.id, payment.amountPaise);
  if (provider.status === "failed") {
    await markPaymentFailed(provider, "CUSTOMER");
    return { ok: false, code: "payment_failed", message: "The payment didn't go through. You can try again." };
  }
  return confirmPayment(provider, "CUSTOMER", gateway);
}

/**
 * Safety net for missed webhooks / closed browsers: asks Razorpay about unpaid
 * orders, confirms any that were captured, then releases expired reservations.
 */
export async function reconcile(gateway: PaymentGateway = razorpayGateway, now = new Date()) {
  const open = await db.payment.findMany({
    where: { status: { in: ["CREATED", "AUTHORIZED", "FAILED"] }, order: { status: { in: ["pending_payment", "payment_failed"] } }, createdAt: { lt: new Date(now.getTime() - 2 * 60_000) } },
    take: 50,
  });
  let confirmed = 0;
  for (const p of open) {
    try {
      const payments = await gateway.fetchOrderPayments(p.providerOrderId);
      let captured = payments.find((x) => x.status === "captured");
      const authorized = payments.find((x) => x.status === "authorized");
      if (!captured && authorized) captured = await gateway.capturePayment(authorized.id, p.amountPaise);
      if (captured?.status === "captured") {
        const r = await confirmPayment(captured, "SYSTEM", gateway);
        if (r.ok && r.status === "confirmed") confirmed++;
      }
    } catch (e) {
      console.error("[reconcile] provider lookup failed", { paymentId: p.id, error: e instanceof Error ? e.message : String(e) });
    }
  }
  const released = await releaseExpiredReservations({ now });
  return { checked: open.length, confirmed, released };
}

// ----------------------------------------------------------- Read

export async function getOrderForViewer(orderId: string, accessToken: string | null) {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!order || !accessToken || order.accessTokenHash !== sha256(accessToken)) return null;
  return {
    id: order.id,
    number: orderNumber(order.seq),
    status: order.status,
    fullName: order.fullName,
    email: order.email,
    createdAt: order.createdAt.toISOString(),
    reservationExpiresAt: order.reservationExpiresAt.toISOString(),
    shippingAddress: order.shippingAddress as Record<string, string>,
    subtotalPaise: order.subtotalPaise,
    discountPaise: order.discountPaise,
    shippingPaise: order.shippingPaise,
    totalPaise: order.totalPaise,
    couponCode: order.couponCode,
    paymentStatus: order.payments[0]?.status ?? null,
    items: order.items.map((i) => ({ sku: i.sku, productName: i.productName, productSlug: i.productSlug, variantLabel: i.variantLabel, image: i.image as unknown as CatalogImage, quantity: i.quantity, lineTotalPaise: i.lineTotalPaise })),
  };
}
