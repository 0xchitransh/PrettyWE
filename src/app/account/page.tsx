import type { Metadata } from "next";
import { PageIntro } from "@/components/catalog/catalog-view";
import { AccountClient } from "./account-client";
export const metadata: Metadata = { title: "Account", robots: { index: false } };
export default function AccountPage() {
  return (
    <div className="container-pw max-w-3xl py-10">
      <PageIntro eyebrow="Your account" title="Account" />
      <AccountClient />
    </div>
  );
}
