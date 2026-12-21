import type { Metadata } from "next";
import { PageIntro } from "@/components/catalog/catalog-view";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="container-pw max-w-2xl py-10">
      <PageIntro eyebrow="Your account" title="Accounts are coming soon" />
      <div className="rounded-card border border-line bg-pearl p-6">
        <p>
          Sign-up, order history and saved addresses open together with checkout. Until then your bag and wishlist are saved on this device, and they will
          move into your account when you first sign in.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/wishlist">View wishlist</ButtonLink>
          <ButtonLink href="/shop" variant="secondary">
            Keep browsing
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
