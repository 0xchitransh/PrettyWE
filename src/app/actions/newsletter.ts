"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/server/db";
import { rateLimit } from "@/server/http";

export interface NewsletterState {
  status: "idle" | "invalid" | "unavailable" | "subscribed";
  message: string;
  fieldErrors?: { email?: string; consent?: string };
}

const schema = z.object({
  email: z
    .string({ error: "Please enter your email address." })
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email({ error: "Please enter a valid email address." })),
  consent: z.literal("yes", { error: "Please tick the box to agree to receive emails." }),
});

/** Newsletter sign-up. Stores the address with the time consent was given. Re-subscribing is harmless. */
export async function subscribeToNewsletter(_prev: NewsletterState, formData: FormData): Promise<NewsletterState> {
  const parsed = schema.safeParse({
    email: formData.get("email"),
    consent: formData.get("consent"),
  });
  if (!parsed.success) {
    const errors = z.flattenError(parsed.error).fieldErrors;
    return {
      status: "invalid",
      message: "Please check the highlighted fields.",
      fieldErrors: { email: errors.email?.[0], consent: errors.consent?.[0] },
    };
  }
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!rateLimit(`newsletter:${ip}`, 5, 60_000).ok) {
    return { status: "unavailable", message: "Too many attempts. Please wait a minute and try again." };
  }
  try {
    await db.newsletterSubscriber.upsert({ where: { email: parsed.data.email }, create: { email: parsed.data.email }, update: {} });
  } catch (e) {
    console.error("[newsletter] could not save subscriber", e instanceof Error ? e.message : e);
    return { status: "unavailable", message: "Sorry, we couldn't save your email just now. Please try again soon." };
  }
  return { status: "subscribed", message: "Thank you! You're on the list." };
}
