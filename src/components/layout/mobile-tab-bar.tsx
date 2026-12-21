"use client";

import clsx from "clsx";
import { Heart, Home, LayoutGrid, ShoppingBag, User } from "lucide-react";
import { useShopUI } from "@/components/providers/shop-ui";
import { CountBubble } from "@/components/ui/primitives";
import { cartCount, useCartItems } from "@/lib/stores/cart-store";
import { useWishlist } from "@/lib/stores/wishlist-store";
import { NavLink } from "./nav-link";

const itemCls =
  "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.65rem] font-bold uppercase tracking-[0.1em]";

/** Thumb-reachable shortcuts on phones. Hidden from md up. */
export function MobileTabBar() {
  const { openCart } = useShopUI();
  const count = cartCount(useCartItems());
  const saved = useWishlist().length;

  const links = [
    { href: "/", label: "Home", icon: Home, exact: true },
    { href: "/shop", label: "Shop", icon: LayoutGrid },
    { href: "/wishlist", label: "Wishlist", icon: Heart, count: saved },
    { href: "/account", label: "Account", icon: User },
  ];

  return (
    <nav
      aria-label="Shortcuts"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="flex">
        {links.map(({ href, label, icon: Icon, exact, count: n }) => (
          <li key={href} className="flex flex-1">
            <NavLink
              href={href}
              exact={exact}
              aria-label={n ? `${label}, ${n} saved` : undefined}
              className={(active) => clsx(itemCls, active ? "text-berry" : "text-muted")}
            >
              <span className="relative">
                <Icon aria-hidden className="h-5 w-5" />
                {n ? (
                  <span className="absolute -right-3 -top-2">
                    <CountBubble count={n} />
                  </span>
                ) : null}
              </span>
              {label}
            </NavLink>
          </li>
        ))}
        <li className="flex flex-1">
          <button type="button" onClick={openCart} className={clsx(itemCls, "text-muted")} aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}>
            <span className="relative">
              <ShoppingBag aria-hidden className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -right-3 -top-2">
                  <CountBubble count={count} />
                </span>
              )}
            </span>
            Bag
          </button>
        </li>
      </ul>
    </nav>
  );
}
