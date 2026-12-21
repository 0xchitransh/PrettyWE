"use client";

import clsx from "clsx";
import { Heart } from "lucide-react";
import { useState } from "react";
import { useShopUI } from "@/components/providers/shop-ui";
import { toggleWishlist, useWishlist } from "@/lib/stores/wishlist-store";

export function WishlistButton({
  slug,
  name,
  variant = "overlay",
  className,
}: {
  slug: string;
  name: string;
  variant?: "overlay" | "inline";
  className?: string;
}) {
  const list = useWishlist();
  const saved = list.includes(slug);
  const { announce } = useShopUI();
  const [pop, setPop] = useState(0);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      onClick={() => {
        const nowSaved = toggleWishlist(slug);
        setPop((n) => n + 1);
        announce(nowSaved ? "Saved to your wishlist" : "Removed from your wishlist");
      }}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-full transition-colors duration-200",
        variant === "overlay" &&
          "h-11 w-11 bg-pearl/90 text-berry shadow-soft backdrop-blur-sm hover:bg-white",
        variant === "inline" &&
          "min-h-12 border border-line px-5 text-xs font-bold uppercase tracking-[0.14em] text-berry hover:border-berry",
        className,
      )}
    >
      <Heart
        key={pop}
        aria-hidden
        className={clsx("h-5 w-5", pop > 0 && "heart-pop", saved ? "fill-cherry text-cherry" : "fill-transparent")}
      />
      {variant === "inline" && <span>{saved ? "Saved" : "Wishlist"}</span>}
    </button>
  );
}
