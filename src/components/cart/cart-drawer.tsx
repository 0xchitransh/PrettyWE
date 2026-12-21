"use client";

import { ShoppingBag } from "lucide-react";
import { useShopUI } from "@/components/providers/shop-ui";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { cartCount } from "@/lib/stores/cart-store";
import { usePricedCart } from "@/lib/stores/use-priced-cart";
import { CartLines } from "./cart-lines";
import { CartTotals, FreeShippingProgress } from "./cart-summary";

export function CartDrawer() {
  const { cartOpen, closeCart } = useShopUI();
  const cart = usePricedCart(cartOpen);
  const count = cartCount(cart.items);
  const blocked = cart.data?.lines.some((l) => l.issue === "unavailable") ?? false;

  return (
    <Sheet
      open={cartOpen}
      onClose={closeCart}
      side="right"
      title="Your bag"
      description={count > 0 ? `${count} ${count === 1 ? "item" : "items"}` : undefined}
      footer={
        cart.data && !cart.empty ? (
          <div className="space-y-4">
            <FreeShippingProgress subtotalPaise={cart.data.subtotalPaise} thresholdPaise={cart.data.freeShippingThresholdPaise} />
            <CartTotals data={cart.data} />
            <div className="grid gap-2">
              {blocked ? (
                <>
                  <Button disabled aria-describedby="cart-blocked">
                    Checkout
                  </Button>
                  <p id="cart-blocked" className="text-center text-xs font-semibold text-cherry">
                    Remove sold-out items to continue.
                  </p>
                </>
              ) : (
                <ButtonLink href="/checkout" onNavigate={closeCart}>
                  Checkout
                </ButtonLink>
              )}
              <ButtonLink href="/cart" onNavigate={closeCart} variant="secondary">
                View bag
              </ButtonLink>
            </div>
          </div>
        ) : undefined
      }
    >
      <div className="px-5">
        {cart.empty ? (
          <EmptyState
            title="Your bag is empty"
            icon={<ShoppingBag aria-hidden className="h-8 w-8" />}
            action={
              <ButtonLink href="/new-arrivals" onNavigate={closeCart}>
                Discover new arrivals
              </ButtonLink>
            }
          >
            Pretty things are waiting for you.
          </EmptyState>
        ) : cart.error && !cart.data ? (
          <EmptyState title="We couldn't load your bag" action={<Button onClick={cart.retry}>Try again</Button>}>
            Please check your connection.
          </EmptyState>
        ) : !cart.data ? (
          <div className="space-y-4 py-4" aria-busy="true" aria-label="Loading your bag">
            {[0, 1].map((i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="aspect-[4/5] w-20" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div aria-busy={cart.loading || undefined} className={cart.loading ? "opacity-70 transition-opacity" : undefined}>
            <CartLines lines={cart.data.lines} onNavigate={closeCart} />
          </div>
        )}
      </div>
    </Sheet>
  );
}
