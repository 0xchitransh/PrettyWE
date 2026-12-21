import type { Metadata } from "next";
import { PageIntro } from "@/components/catalog/catalog-view";
import { WishlistClient } from "./wishlist-client";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="container-pw py-8">
      <PageIntro
        eyebrow="Saved for later"
        title="Your wishlist"
        description="Saved on this device. Once accounts open, your wishlist will sync when you sign in."
      />
      <WishlistClient />
    </div>
  );
}
