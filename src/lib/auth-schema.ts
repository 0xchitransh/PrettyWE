import { z } from "zod";
import { addressSchema, contactSchema } from "./checkout-schema";
const email = z.string().trim().toLowerCase().max(254).pipe(z.email({ error: "Please enter a valid email address." }));
export const passwordSchema = z
  .string({ error: "Please choose a password." })
  .min(8, "Use at least 8 characters.")
  .max(128, "That password is too long.");
export const registerSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80).refine((v) => !/[<>]/.test(v), "Please remove < and >."),
  email,
  password: passwordSchema,
  phone: contactSchema.shape.phone.optional(),
});
export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
export const savedAddressSchema = addressSchema.extend({
  fullName: contactSchema.shape.fullName,
  phone: contactSchema.shape.phone,
  isDefault: z.boolean().optional().default(false),
});
export const wishlistSyncSchema = z.object({ slugs: z.array(z.string().min(1).max(120)).max(100) });
export const newsletterSchema = z.object({ email });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(20).max(100), password: passwordSchema });
export const changePasswordSchema = z.object({ current: z.string().min(1).max(128), next: passwordSchema });
