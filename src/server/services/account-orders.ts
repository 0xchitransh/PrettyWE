import "server-only";
import type { CatalogImage } from "@/lib/catalog-types";
import { db } from "@/server/db";
import { assertTransition, canTransition, orderNumber } from "./order-state";
/** Orders a signed-in customer placed while signed in. Guest orders stay reachable via their email link. */
const orderInclude = { items: true, events: { orderBy: { createdAt: "asc" as const } } };
function shape(o: Awaited<ReturnType<typeof loadOrder>> & {}) {
  return {
    id: o.id,
    number: orderNumber(o.seq),
    status: o.status,
    createdAt: o.createdAt.toISOString(),
    subtotalPaise: o.subtotalPaise,
    discountPaise: o.discountPaise,
    shippingPaise: o.shippingPaise,
    totalPaise: o.totalPaise,
    couponCode: o.couponCode,
    carrier: o.carrier,
    trackingNumber: o.trackingNumber,
    shippingAddress: o.shippingAddress as Record<string, string>,
    canRequestReturn: canTransition(o.status, "return_requested") && o.items.length > 0,
    items: o.items.map((i) => ({
      sku: i.sku,
      productName: i.productName,
      productSlug: i.productSlug,
      variantLabel: i.variantLabel,
      image: i.image as unknown as CatalogImage,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
      lineTotalPaise: i.lineTotalPaise,
    })),
    timeline: o.events.map((e) => ({ status: e.toStatus, at: e.createdAt.toISOString() })),
  };
}
function loadOrder(userId: string, id: string) {
  return db.order.findFirst({ where: { id, userId }, include: orderInclude });
}
export async function listUserOrders(userId: string) {
  // Unpaid attempts are hidden: they are not orders yet.
  const orders = await db.order.findMany({
    where: { userId, status: { notIn: ["pending_payment", "payment_failed"] } },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return orders.map(shape);
}
export async function getUserOrder(userId: string, id: string) {
  const o = await loadOrder(userId, id);
  return o ? shape(o) : null;
}
export async function requestReturn(userId: string, id: string, reason: string): Promise<{ ok: true } | { ok: false; status: 404 | 409; message: string }> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
    const order = await tx.order.findFirst({ where: { id, userId }, include: { items: { include: { variant: { select: { product: { select: { returnEligible: true } } } } } } } });
    if (!order) return { ok: false as const, status: 404 as const, message: "Order not found." };
    if (!canTransition(order.status, "return_requested")) return { ok: false as const, status: 409 as const, message: "This order can't be returned right now." };
    if (order.items.some((i) => !i.variant.product.returnEligible)) {
      return { ok: false as const, status: 409 as const, message: "This order contains items that aren't eligible for return." };
    }
    assertTransition(order.status, "return_requested");
    await tx.order.update({ where: { id }, data: { status: "return_requested" } });
    await tx.orderEvent.create({ data: { orderId: id, fromStatus: order.status, toStatus: "return_requested", actorType: "CUSTOMER", actorId: userId, note: reason } });
    return { ok: true as const };
  });
}
