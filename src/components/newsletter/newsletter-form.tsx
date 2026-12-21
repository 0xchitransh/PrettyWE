"use client";

import Link from "next/link";
import clsx from "clsx";
import { useActionState, useId } from "react";
import { subscribeToNewsletter, type NewsletterState } from "@/app/actions/newsletter";
import { Button } from "@/components/ui/button";

const initial: NewsletterState = { status: "idle", message: "" };

export function NewsletterForm({ tone = "light", compact = false }: { tone?: "light" | "dark"; compact?: boolean }) {
  const [state, action, pending] = useActionState(subscribeToNewsletter, initial);
  const id = useId();
  const emailError = state.fieldErrors?.email;
  const consentError = state.fieldErrors?.consent;
  const dark = tone === "dark";

  return (
    <form action={action} noValidate className="w-full space-y-3">
      <div className={clsx("flex gap-2", compact ? "flex-col" : "flex-col sm:flex-row")}>
        <div className="flex-1">
          <label htmlFor={`${id}-email`} className="sr-only">
            Email address
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="Your email address"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? `${id}-email-error` : undefined}
            className={clsx(
              "min-h-12 w-full rounded-full border px-5 text-base outline-none transition-colors",
              dark
                ? "border-white/40 bg-white/10 text-white placeholder:text-white/80 focus:border-white"
                : "border-line bg-pearl text-espresso placeholder:text-muted focus:border-berry",
              emailError && (dark ? "border-white" : "border-cherry"),
            )}
          />
          {emailError && (
            <p id={`${id}-email-error`} className={clsx("mt-1.5 px-2 text-sm font-semibold", dark ? "text-white" : "text-cherry")}>
              {emailError}
            </p>
          )}
        </div>
        <Button type="submit" variant={dark ? "light" : "primary"} loading={pending} loadingLabel="Sending">
          Subscribe
        </Button>
      </div>

      <div>
        <label className={clsx("flex items-start gap-3 text-sm", dark ? "text-white" : "text-espresso")}>
          <input
            type="checkbox"
            name="consent"
            value="yes"
            required
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? `${id}-consent-error` : undefined}
            className="mt-0.5 h-5 w-5 shrink-0 accent-berry"
          />
          <span>
            Yes, email me new drops and offers from PRETTYWE. I can unsubscribe any time. See the{" "}
            <Link href="/privacy" className="underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {consentError && (
          <p id={`${id}-consent-error`} className={clsx("mt-1.5 text-sm font-semibold", dark ? "text-white" : "text-cherry")}>
            {consentError}
          </p>
        )}
      </div>

      <p role="status" className={clsx("min-h-5 text-sm", dark ? "text-white" : "text-espresso")}>
        {state.status === "unavailable" || state.status === "subscribed" ? state.message : ""}
      </p>
    </form>
  );
}
