import type { Metadata } from "next";
import { PageIntro } from "@/components/catalog/catalog-view";
import { CartPageClient } from "./cart-page-client";

export const metadata: Metadata = { title: "Your Bag", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-pw py-8">
      <PageIntro title="Your bag" />
      <CartPageClient />
    </div>
  );
}
