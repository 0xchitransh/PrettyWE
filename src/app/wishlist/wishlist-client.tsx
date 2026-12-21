"use client";

import { Heart } from "lucide-react";
import { useEffect, useState } from "react";
import type { ProductSummary } from "@/lib/catalog-types";
import { useWishlist } from "@/lib/stores/wishlist-store";
import { CatalogImage } from "@/components/product/catalog-image";
import { QuickAdd } from "@/components/product/quick-add";
import { WishlistButton } from "@/components/product/wishlist-button";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Price, Skeleton } from "@/components/ui/primitives";
import Link from "next/link";

export function WishlistClient() {
  const slugs = useWishlist();
  const key = slugs.join(",");
  const [data, setData] = useState<{ key: string; items: ProductSummary[] } | null>(null);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch("/api/products/summaries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slugs: key.split(",") }),
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: ProductSummary[] }) => setData({ key, items: d.items }))
      .catch(() => {});
    return () => controller.abort();
  }, [key]);

  if (!key) {
    return (
      <EmptyState title="Your wishlist is empty" icon={<Heart aria-hidden className="h-8 w-8" />} action={<ButtonLink href="/shop">Find something pretty</ButtonLink>}>
        Tap the heart on any piece to save it here.
      </EmptyState>
    );
  }

  // Keep showing the previous list while a change re-fetches; removals filter instantly.
  const items = data ? data.items.filter((p) => slugs.includes(p.slug)) : null;
  if (!items) {
    return (
      <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
        {slugs.slice(0, 4).map((s) => (
          <Skeleton key={s} className="aspect-[4/5] rounded-card" />
        ))}
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-4">
      {items.map((p) => (
        <li key={p.id} className="flex flex-col gap-2">
          <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-ivory-deep">
            <Link href={`/p/${p.slug}`} aria-label={p.name} className="absolute inset-0">
              <CatalogImage image={p.images[0]} sizes="(min-width: 768px) 25vw, 50vw" />
            </Link>
            <div className="absolute right-2.5 top-2.5">
              <WishlistButton slug={p.slug} name={p.name} />
            </div>
          </div>
          <Link href={`/p/${p.slug}`} className="font-semibold hover:text-berry">
            {p.name}
          </Link>
          <Price pricePaise={p.pricePaise} mrpPaise={p.mrpPaise} from={p.priceVaries} size="sm" />
          {p.inStock ? (
            <QuickAdd sku={p.quickAddSku} slug={p.slug} name={p.name} inStock />
          ) : (
            <p className="text-sm font-semibold text-cherry">Sold out</p>
          )}
        </li>
      ))}
    </ul>
  );
}
