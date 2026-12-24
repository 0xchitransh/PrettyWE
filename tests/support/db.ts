import { randomUUID } from "node:crypto";
import { seedDemo } from "../../prisma/seed/seed";
import { db } from "@/server/db";
import type { CheckoutData } from "@/lib/checkout-schema";

/** Wipes orders and coupons, and restores demo catalogue stock. */
export async function resetDatabase() {
  await db.$executeRawUnsafe(
    `TRUNCATE "WebhookEvent", "CouponRedemption", "Coupon", "OrderEvent", "StockReservation", "Payment", "OrderItem", "Order", "ServiceArea", "PasswordReset", "Session", "WishlistItem", "Address", "User", "NewsletterSubscriber" RESTART IDENTITY CASCADE`,
  );
  await db.$executeRawUnsafe(`ALTER SEQUENCE "Order_seq_seq" RESTART WITH 100001`);
  await seedDemo(db, { resetStock: true });
}

export function checkoutInput(items: { sku: string; quantity: number }[], overrides: Partial<CheckoutData> = {}): CheckoutData {
  return {
    checkoutKey: randomUUID(),
    items,
    contact: { fullName: "Asha Test", email: "asha@example.com", phone: "9876543210" },
    address: { line1: "12 Rose Lane", line2: "", landmark: "", city: "Pune", state: "Maharashtra", pincode: "411001" },
    couponCode: "",
    ...overrides,
  };
}

export async function stockOf(sku: string) {
  const v = await db.variant.findUniqueOrThrow({ where: { sku } });
  return { onHand: v.stockOnHand, reserved: v.stockReserved };
}
