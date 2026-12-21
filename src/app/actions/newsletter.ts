"use server";

import { z } from "zod";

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

/**
 * Newsletter sign-up. Input is validated now; storing the subscriber (with a
 * consent record and double opt-in email) needs the database and email
 * provider from Phase 3. Until then we say so plainly and store nothing.
 */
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
  return {
    status: "unavailable",
    message: "Thank you! Newsletter sign-up isn't live yet, so we haven't saved your email. Please check back soon.",
  };
}
