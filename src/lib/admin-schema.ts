import { z } from "zod";
import { OrderStatus } from "@/generated/prisma/enums";
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.").max(80);
const sku = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]*$/, "SKUs use letters, numbers, - and _.").max(64);
const paise = z.number().int().min(1).max(100_000_000);
const text = (max: number) => z.string().trim().min(1).max(max);
export const orderStatusFilter = z.enum(Object.values(OrderStatus) as [OrderStatus, ...OrderStatus[]]);
export const transitionSchema = z.object({
  to: orderStatusFilter,
  note: z.string().trim().max(500).optional(),
  carrier: z.string().trim().max(60).optional(),
  trackingNumber: z.string().trim().max(60).optional(),
});
export const variantPatchSchema = z
  .object({
    pricePaise: paise.optional(),
    mrpPaise: paise.optional(),
    stockOnHand: z.number().int().min(0).max(1_000_000).optional(),
    stockAdjust: z.number().int().min(-1_000_000).max(1_000_000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change.")
  .refine((v) => v.stockOnHand === undefined || v.stockAdjust === undefined, "Send either stockOnHand or stockAdjust, not both.");
export const productPatchSchema = z
  .object({
    name: text(120),
    description: text(4000),
    highlights: z.array(text(200)).max(10),
    material: text(200),
    care: text(300),
    countryOfOrigin: text(60),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
    returnEligible: z.boolean(),
    bestsellerPinned: z.boolean(),
    hsnCode: z.string().trim().regex(/^\d{4,8}$/).nullable(),
    gstRateBps: z.number().int().min(0).max(2800).nullable(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to change.");
const image = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("photo"), src: z.union([z.url({ protocol: /^https$/ }), z.string().regex(/^\/products\/[A-Za-z0-9%._\/-]+$/, "Use an https URL or a /products/... path.").refine((v) => !v.includes(".."), "Invalid path.")]), width: z.number().int().min(1).max(10000), height: z.number().int().min(1).max(10000), alt: text(200) }),
  z.object({
    kind: z.literal("demo"),
    motif: z.enum(["dress", "top", "skirt", "bag", "tote", "earrings", "necklace", "ring", "bow", "clip", "scrunchie", "heels", "flats", "watch", "sunglasses", "lipstick", "compact", "gift", "candle"]),
    palette: z.enum(["blush", "berry", "ivory", "champagne", "cherry", "rose", "sage"]),
    alt: text(200),
  }),
]);
export const newProductSchema = z.object({
  slug,
  name: text(120),
  categorySlug: slug,
  description: text(4000),
  highlights: z.array(text(200)).max(10).default([]),
  material: text(200),
  care: text(300),
  countryOfOrigin: text(60),
  images: z.array(image).min(1).max(10),
  returnEligible: z.boolean().default(true),
  status: z.enum(["DRAFT", "ACTIVE"]).default("DRAFT"),
  hsnCode: z.string().trim().regex(/^\d{4,8}$/).nullable().optional(),
  gstRateBps: z.number().int().min(0).max(2800).nullable().optional(),
  collections: z.array(slug).max(10).default([]),
  variants: z
    .array(
      z
        .object({
          sku,
          size: z.string().trim().max(20).nullable().default(null),
          colourName: text(40),
          colourHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          pricePaise: paise,
          mrpPaise: paise,
          stockOnHand: z.number().int().min(0).max(1_000_000).default(0),
        })
        .refine((v) => v.pricePaise <= v.mrpPaise, { message: "Price can't be higher than MRP.", path: ["pricePaise"] }),
    )
    .min(1)
    .max(60),
});
const couponBase = z.object({
  description: text(200),
  value: z.number().int().min(1),
  minOrderPaise: z.number().int().min(0).default(0),
  maxDiscountPaise: z.number().int().min(1).nullable().default(null),
  startsAt: z.coerce.date().default(() => new Date()),
  endsAt: z.coerce.date().nullable().default(null),
  usageLimit: z.number().int().min(1).nullable().default(null),
  perCustomerLimit: z.number().int().min(1).nullable().default(null),
  isActive: z.boolean().default(true),
});
export const newCouponSchema = couponBase
  .extend({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "Codes use 3-32 letters, numbers, - and _."), type: z.enum(["PERCENT", "FLAT"]) })
  .refine((c) => c.type !== "PERCENT" || c.value <= 9000, { message: "A percentage can't exceed 90% (value is in basis points: 1000 = 10%).", path: ["value"] })
  .refine((c) => !c.endsAt || c.endsAt > c.startsAt, { message: "The end date must be after the start.", path: ["endsAt"] });
export const couponPatchSchema = couponBase.partial().strict().refine((v) => Object.keys(v).length > 0, "Nothing to change.");
export const serviceAreaSchema = z
  .object({ prefix: z.string().regex(/^[1-9]\d{0,5}$/, "A pincode or its first 1-6 digits."), codAllowed: z.boolean().default(false), etaMinDays: z.number().int().min(0).max(60), etaMaxDays: z.number().int().min(0).max(60) })
  .refine((a) => a.etaMinDays <= a.etaMaxDays, { message: "Minimum days can't exceed maximum.", path: ["etaMinDays"] });
