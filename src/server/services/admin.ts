import "server-only";
import { revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { razorpayGateway, type PaymentGateway } from "@/server/payments/gateway";
import { CATALOG_TAG } from "./catalog";
import { canTransition, orderNumber } from "./order-state";

/**
 * Owner/staff operations. Every state change goes through the same
 * transition table as checkout and is recorded as an OrderEvent.
 */
export type Result<T = object> = ({ ok: true } & T) | { ok: false; status: 400 | 404 | 409 | 502; message: string };
const fail = (status: 400 | 404 | 409 | 502, message: string) => ({ ok: false as const, status, message });

export function invalidateCatalog() {
  try {
    revalidateTag(CATALOG_TAG, "max");
  } catch {
    // Outside a Next.js request (tests, scripts) there is no cache to invalidate.
  }
}

// ---------------------------------------------------------------- Dashboard
const REVENUE_STATUSES: OrderStatus[] = ["confirmed", "packed", "shipped", "delivered", "return_requested"];
export async function dashboardStats(now = new Date()) {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const [byStatus, revenue, today, lowStock, subscribers, customers] = await Promise.all([
    db.order.groupBy({ by: ["status"], _count: true }),
    db.order.aggregate({ where: { status: { in: REVENUE_STATUSES } }, _sum: { totalPaise: true } }),
    db.order.aggregate({ where: { confirmedAt: { gte: startOfDay } }, _count: true, _sum: { totalPaise: true } }),
    db.$queryRaw<{ sku: string; name: string; available: number }[]>`
      SELECT v.sku, p.name, (v."stockOnHand" - v."stockReserved")::int AS available
      FROM "Variant" v JOIN "Product" p ON p.id = v."productId"
      WHERE v."isActive" = true AND p.status = 'ACTIVE' AND v."stockOnHand" - v."stockReserved" <= 3
      ORDER BY available ASC, v.sku LIMIT 50`,
    db.newsletterSubscriber.count(),
    db.user.count({ where: { role: "CUSTOMER" } }),
  ]);
  return {
    ordersByStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count])),
    revenuePaise: revenue._sum.totalPaise ?? 0,
    today: { orders: today._count, revenuePaise: today._sum.totalPaise ?? 0 },
    lowStock,
    newsletterSubscribers: subscribers,
    customers,
  };
}

// ------------------------------------------------------------------- Orders
export async function listOrders(opts: { status?: OrderStatus; q?: string; page?: number; pageSize?: number }) {
  const pageSize = Math.min(opts.pageSize ?? 25, 100);
  const page = Math.max(opts.page ?? 1, 1);
  const q = opts.q?.trim();
  const seq = q && /^(pw-)?\d{4,9}$/i.test(q) ? Number(q.replace(/^pw-/i, "")) : null;
  const where: Prisma.OrderWhereInput = {
    // Unpaid checkouts are noise in the owner's list unless asked for explicitly.
    ...(opts.status ? { status: opts.status } : { status: { notIn: ["pending_payment", "payment_failed"] } }),
    ...(q ? { OR: [...(seq ? [{ seq }] : []), { email: { contains: q, mode: "insensitive" } }, { fullName: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
  };
  const [total, rows] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { _count: { select: { items: true } } } }),
  ]);
  return {
    total,
    page,
    pageSize,
    orders: rows.map((o) => ({
      id: o.id,
      number: orderNumber(o.seq),
      status: o.status,
      fullName: o.fullName,
      email: o.email,
      totalPaise: o.totalPaise,
      itemCount: o._count.items,
      createdAt: o.createdAt.toISOString(),
    })),
  };
}

export async function getOrderDetail(id: string) {
  const o = await db.order.findUnique({
    where: { id },
    include: { items: true, payments: { orderBy: { createdAt: "desc" } }, events: { orderBy: { createdAt: "asc" } } },
  });
  if (!o) return null;
  return {
    id: o.id,
    number: orderNumber(o.seq),
    status: o.status,
    fullName: o.fullName,
    email: o.email,
    phone: o.phone,
    userId: o.userId,
    shippingAddress: o.shippingAddress as Record<string, string>,
    subtotalPaise: o.subtotalPaise,
    discountPaise: o.discountPaise,
    shippingPaise: o.shippingPaise,
    totalPaise: o.totalPaise,
    couponCode: o.couponCode,
    carrier: o.carrier,
    trackingNumber: o.trackingNumber,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({ sku: i.sku, productName: i.productName, variantLabel: i.variantLabel, quantity: i.quantity, unitPricePaise: i.unitPricePaise, lineTotalPaise: i.lineTotalPaise })),
    payments: o.payments.map((p) => ({ providerOrderId: p.providerOrderId, providerPaymentId: p.providerPaymentId, providerRefundId: p.providerRefundId, status: p.status, amountPaise: p.amountPaise, method: p.method })),
    events: o.events.map((e) => ({ from: e.fromStatus, to: e.toStatus, actor: e.actorType, note: e.note, at: e.createdAt.toISOString() })),
  };
}

/** What staff may do. Payment-related states (pending_payment, payment_failed, confirmed-by-payment) belong to the checkout flow. */
const STAFF_MOVES: Partial<Record<OrderStatus, OrderStatus[]>> = {
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["return_requested"],
  return_requested: ["returned", "delivered"],
  returned: ["refunded"],
  cancelled: ["refunded"],
};

export interface TransitionInput {
  to: OrderStatus;
  note?: string;
  carrier?: string;
  trackingNumber?: string;
}

export async function transitionOrder(
  orderId: string,
  input: TransitionInput,
  staffId: string,
  gateway: PaymentGateway = razorpayGateway,
): Promise<Result<{ status: OrderStatus; refund?: "refunded" | "failed" }>> {
  if (input.to === "refunded") {
    const r = await refundOrder(orderId, staffId, gateway);
    return r.ok ? { ok: true, status: "refunded" } : r;
  }
  const moved = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) return fail(404, "Order not found.");
    if (!STAFF_MOVES[order.status]?.includes(input.to) || !canTransition(order.status, input.to)) {
      return fail(409, `An order that is ${order.status.replace("_", " ")} can't be changed to ${input.to.replace("_", " ")}.`);
    }
    if (input.to === "shipped" && (!input.carrier?.trim() || !input.trackingNumber?.trim())) {
      return fail(400, "Enter the courier and tracking number before marking an order as shipped.");
    }
    // Paid stock leaves the warehouse record at payment; it comes back on cancellation or return.
    const restock = input.to === "returned" || (input.to === "cancelled" && (order.status === "confirmed" || order.status === "packed"));
    if (restock) {
      for (const i of order.items) await tx.$executeRaw`UPDATE "Variant" SET "stockOnHand" = "stockOnHand" + ${i.quantity} WHERE id = ${i.variantId}`;
    }
    await tx.order.update({
      where: { id: orderId },
      data: { status: input.to, ...(input.to === "shipped" ? { carrier: input.carrier!.trim(), trackingNumber: input.trackingNumber!.trim() } : {}) },
    });
    await tx.orderEvent.create({ data: { orderId, fromStatus: order.status, toStatus: input.to, actorType: "STAFF", actorId: staffId, note: input.note?.trim() || null } });
    return { ok: true as const, restock };
  });
  if (!moved.ok) return moved;
  if (moved.restock) invalidateCatalog();
  if (input.to === "cancelled") {
    // Paid orders are refunded straight away. If the provider is down the order stays "cancelled" and the refund can be retried.
    const r = await refundOrder(orderId, staffId, gateway);
    return { ok: true, status: r.ok ? "refunded" : "cancelled", refund: r.ok ? "refunded" : "failed" };
  }
  return { ok: true, status: input.to };
}

/** Refunds the captured payment of a cancelled or returned order. Safe to retry. */
export async function refundOrder(orderId: string, staffId: string, gateway: PaymentGateway = razorpayGateway): Promise<Result> {
  const claimed = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { payments: true } });
    if (!order) return fail(404, "Order not found.");
    if (order.status !== "cancelled" && order.status !== "returned") return fail(409, "Only cancelled or returned orders can be refunded.");
    const payment = order.payments.find((p) => p.status === "CAPTURED" && p.providerPaymentId);
    if (!payment) return fail(409, "There is no captured payment to refund (it may already be refunded or still processing).");
    const n = await tx.payment.updateMany({ where: { id: payment.id, status: "CAPTURED" }, data: { status: "REFUND_PENDING" } });
    if (n.count !== 1) return fail(409, "A refund is already in progress.");
    return { ok: true as const, from: order.status, payment };
  });
  if (!claimed.ok) return claimed;
  const { payment } = claimed;
  let refundId: string;
  try {
    refundId = (await gateway.refundPayment(payment.providerPaymentId!, payment.amountPaise, "staff_refund")).id;
  } catch (e) {
    console.error("[admin] refund failed", { orderId, error: e instanceof Error ? e.message : String(e) });
    await db.payment.update({ where: { id: payment.id }, data: { status: "CAPTURED" } });
    return fail(502, "The payment provider couldn't process the refund. Nothing was changed; please try again.");
  }
  await db.$transaction([
    db.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED", providerRefundId: refundId } }),
    db.order.update({ where: { id: orderId }, data: { status: "refunded" } }),
    db.orderEvent.create({ data: { orderId, fromStatus: claimed.from, toStatus: "refunded", actorType: "STAFF", actorId: staffId, note: `Refund ${refundId} initiated` } }),
  ]);
  return { ok: true };
}

// ----------------------------------------------------------------- Products
export async function listProducts(opts: { q?: string; status?: "DRAFT" | "ACTIVE" | "ARCHIVED"; page?: number; pageSize?: number }) {
  const pageSize = Math.min(opts.pageSize ?? 25, 100);
  const page = Math.max(opts.page ?? 1, 1);
  const q = opts.q?.trim();
  const where: Prisma.ProductWhereInput = {
    ...(opts.status ? { status: opts.status } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }, { variants: { some: { sku: { contains: q, mode: "insensitive" } } } }] } : {}),
  };
  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { category: { select: { slug: true } }, variants: { orderBy: { sortOrder: "asc" } } } }),
  ]);
  return {
    total,
    page,
    pageSize,
    products: rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      status: p.status,
      isDemo: p.isDemo,
      categorySlug: p.category.slug,
      variants: p.variants.map((v) => ({
        sku: v.sku,
        size: v.size,
        colourName: v.colourName,
        pricePaise: v.pricePaise,
        mrpPaise: v.mrpPaise,
        stockOnHand: v.stockOnHand,
        stockReserved: v.stockReserved,
        isActive: v.isActive,
      })),
    })),
  };
}

export interface ProductPatch {
  name?: string;
  description?: string;
  highlights?: string[];
  material?: string;
  care?: string;
  countryOfOrigin?: string;
  status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
  returnEligible?: boolean;
  bestsellerPinned?: boolean;
  hsnCode?: string | null;
  gstRateBps?: number | null;
}
export async function updateProduct(slug: string, patch: ProductPatch): Promise<Result> {
  try {
    await db.product.update({ where: { slug }, data: patch });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") return fail(404, "Product not found.");
    throw e;
  }
  invalidateCatalog();
  return { ok: true };
}

export interface VariantPatch {
  pricePaise?: number;
  mrpPaise?: number;
  /** Absolute stock count. */
  stockOnHand?: number;
  /** Relative change, e.g. +20 for a delivery or -1 for a damaged unit. */
  stockAdjust?: number;
  isActive?: boolean;
}
export async function updateVariant(sku: string, patch: VariantPatch): Promise<Result> {
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string; pricePaise: number; mrpPaise: number; stockOnHand: number; stockReserved: number }[]>`
      SELECT id, "pricePaise", "mrpPaise", "stockOnHand", "stockReserved" FROM "Variant" WHERE sku = ${sku} FOR UPDATE`;
    const v = rows[0];
    if (!v) return fail(404, "Variant not found.");
    const price = patch.pricePaise ?? v.pricePaise;
    const mrp = patch.mrpPaise ?? v.mrpPaise;
    if (price <= 0 || price > mrp) return fail(400, "The selling price must be above zero and no higher than the MRP.");
    const stock = patch.stockOnHand ?? v.stockOnHand + (patch.stockAdjust ?? 0);
    if (stock < v.stockReserved) return fail(409, `${v.stockReserved} unit(s) are held by customers who are checking out, so stock can't go below that.`);
    await tx.variant.update({ where: { id: v.id }, data: { pricePaise: price, mrpPaise: mrp, stockOnHand: stock, ...(patch.isActive === undefined ? {} : { isActive: patch.isActive }) } });
    invalidateCatalog();
    return { ok: true as const };
  });
}

export interface NewProduct {
  slug: string;
  name: string;
  categorySlug: string;
  description: string;
  highlights: string[];
  material: string;
  care: string;
  countryOfOrigin: string;
  images: object[];
  returnEligible: boolean;
  status: "DRAFT" | "ACTIVE";
  hsnCode?: string | null;
  gstRateBps?: number | null;
  collections: string[];
  variants: { sku: string; size: string | null; colourName: string; colourHex: string; pricePaise: number; mrpPaise: number; stockOnHand: number }[];
}
export async function createProduct(input: NewProduct): Promise<Result<{ id: string }>> {
  const category = await db.category.findUnique({ where: { slug: input.categorySlug }, select: { id: true } });
  if (!category) return fail(400, "Unknown category.");
  const collections = await db.collection.findMany({ where: { slug: { in: input.collections } }, select: { id: true } });
  if (collections.length !== new Set(input.collections).size) return fail(400, "Unknown collection.");
  if (new Set(input.variants.map((v) => v.sku)).size !== input.variants.length) return fail(400, "SKUs must be unique.");
  try {
    const product = await db.product.create({
      data: {
        slug: input.slug,
        name: input.name,
        description: input.description,
        highlights: input.highlights,
        material: input.material,
        care: input.care,
        countryOfOrigin: input.countryOfOrigin,
        images: input.images as Prisma.InputJsonValue,
        returnEligible: input.returnEligible,
        status: input.status,
        hsnCode: input.hsnCode ?? null,
        gstRateBps: input.gstRateBps ?? null,
        publishedAt: new Date(),
        isDemo: false,
        categoryId: category.id,
        collections: { create: collections.map((c, i) => ({ collectionId: c.id, sortOrder: i })) },
        variants: { create: input.variants.map((v, i) => ({ ...v, sortOrder: i })) },
      },
    });
    invalidateCatalog();
    return { ok: true, id: product.id };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return fail(409, "A product or SKU with that slug/SKU already exists.");
    throw e;
  }
}

// ------------------------------------------------------------------ Coupons
export async function listCoupons() {
  return db.coupon.findMany({ orderBy: { createdAt: "desc" } });
}
export interface CouponInput {
  code: string;
  description: string;
  type: "PERCENT" | "FLAT";
  value: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  startsAt: Date;
  endsAt: Date | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  isActive: boolean;
}
export async function createCoupon(input: CouponInput): Promise<Result<{ id: string }>> {
  try {
    const c = await db.coupon.create({ data: input });
    return { ok: true, id: c.id };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return fail(409, "That coupon code already exists.");
    throw e;
  }
}
export async function updateCoupon(id: string, patch: Partial<Omit<CouponInput, "code" | "type">>): Promise<Result> {
  const current = await db.coupon.findUnique({ where: { id } });
  if (!current) return fail(404, "Coupon not found.");
  if (patch.usageLimit != null && patch.usageLimit < current.usedCount) return fail(409, `This code has already been used ${current.usedCount} time(s).`);
  await db.coupon.update({ where: { id }, data: patch });
  return { ok: true };
}

// ------------------------------------------------------------ Service areas
export async function listServiceAreas() {
  return db.serviceArea.findMany({ orderBy: { prefix: "asc" } });
}
export async function upsertServiceArea(a: { prefix: string; codAllowed: boolean; etaMinDays: number; etaMaxDays: number }) {
  return db.serviceArea.upsert({ where: { prefix: a.prefix }, create: a, update: a });
}
export async function deleteServiceArea(prefix: string): Promise<boolean> {
  return (await db.serviceArea.deleteMany({ where: { prefix } })).count > 0;
}
