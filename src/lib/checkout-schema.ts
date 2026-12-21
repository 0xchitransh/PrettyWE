import { z } from "zod";

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;

export const PINCODE_RE = /^[1-9][0-9]{5}$/;

const text = (min: number, max: number, label: string) =>
  z
    .string({ error: `Please enter your ${label}.` })
    .trim()
    .min(min, `Please enter your ${label}.`)
    .max(max, `That ${label} is too long.`)
    .refine((v) => !/[<>]/.test(v), `Please remove < and > from your ${label}.`);

export const contactSchema = z.object({
  fullName: text(2, 80, "full name"),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email({ error: "Please enter a valid email address." })),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, "Please enter a valid 10-digit Indian mobile number.")),
});

export const addressSchema = z.object({
  line1: text(3, 120, "house and street"),
  line2: z.string().trim().max(120).optional().default(""),
  landmark: z.string().trim().max(80).optional().default(""),
  city: text(2, 60, "city"),
  state: z.enum(INDIAN_STATES, { error: "Please choose your state." }),
  pincode: z.string().trim().regex(PINCODE_RE, "Please enter a valid 6-digit pincode."),
});

export const checkoutItemsSchema = z
  .array(z.object({ sku: z.string().min(1).max(64), quantity: z.number().int().min(1).max(10) }))
  .min(1, "Your bag is empty.")
  .max(40);

export const checkoutInputSchema = z.object({
  checkoutKey: z.uuid(),
  items: checkoutItemsSchema,
  contact: contactSchema,
  address: addressSchema,
  couponCode: z
    .string()
    .trim()
    .toUpperCase()
    .max(32)
    .regex(/^[A-Z0-9_-]*$/, "Codes use letters and numbers only.")
    .optional()
    .default(""),
});

export type CheckoutInput = z.input<typeof checkoutInputSchema>;
export type CheckoutData = z.output<typeof checkoutInputSchema>;
export type ShippingAddress = z.output<typeof addressSchema>;

export const verifyPaymentSchema = z.object({
  orderId: z.string().min(1).max(40),
  razorpay_order_id: z.string().min(1).max(64),
  razorpay_payment_id: z.string().min(1).max(64),
  razorpay_signature: z.string().min(1).max(256),
});

export const previewSchema = z.object({
  items: checkoutItemsSchema,
  couponCode: checkoutInputSchema.shape.couponCode,
  email: z.string().trim().toLowerCase().max(254).optional().default(""),
  pincode: z.string().trim().max(6).optional().default(""),
});
