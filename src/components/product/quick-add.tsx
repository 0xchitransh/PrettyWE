"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useRef } from "react";
import { flyToBag } from "@/components/motion/cart-flight";
import { useShopUI } from "@/components/providers/shop-ui";
import { addToCart } from "@/lib/stores/cart-store";

const cls =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-pearl/95 px-4 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-berry shadow-soft backdrop-blur-sm transition-[transform,background-color,color] duration-200 hover:bg-berry hover:text-white active:scale-[0.98]";

export function QuickAdd({
  sku,
  slug,
  name,
  inStock,
}: {
  sku: string | null;
  slug: string;
  name: string;
  inStock: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const { announce } = useShopUI();

  if (!inStock) return null;

  if (!sku) {
    return (
      <Link href={`/p/${slug}`} className={cls} aria-label={`Choose options for ${name}`}>
        Choose options
      </Link>
    );
  }

  return (
    <button
      ref={ref}
      type="button"
      className={cls}
      aria-label={`Add ${name} to bag`}
      onClick={() => {
        addToCart(sku, 1);
        flyToBag(ref.current);
        announce(`${name} added to your bag`);
      }}
    >
      <Plus aria-hidden className="h-4 w-4" />
      Quick add
    </button>
  );
}
