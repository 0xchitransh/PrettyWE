"use client";

import { ShoppingBag } from "lucide-react";
import { CartLines } from "@/components/cart/cart-lines";
import { CartTotals, FreeShippingProgress } from "@/components/cart/cart-summary";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { usePricedCart } from "@/lib/stores/use-priced-cart";

export function CartPageClient() {
  const cart = usePricedCart(true);
  const blocked = cart.data?.lines.some((l) => l.issue === "unavailable") ?? false;

  if (cart.empty) {
    return (
      <EmptyState
        title="Your bag is empty"
        icon={<ShoppingBag aria-hidden className="h-8 w-8" />}
        action={<ButtonLink href="/shop">Start shopping</ButtonLink>}
      >
        Save pieces you love and they&apos;ll wait for you here.
      </EmptyState>
    );
  }
  if (!cart.data) {
    if (cart.error) {
      return (
        <EmptyState title="We couldn't load your bag" action={<Button onClick={cart.retry}>Try again</Button>}>
          Please check your connection.
        </EmptyState>
      );
    }
    return <Skeleton className="h-64" />;
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_24rem]">
      <div aria-busy={cart.loading || undefined}>
        <CartLines lines={cart.data.lines} allowVariantChange />
      </div>
      <aside aria-label="Order summary" className="h-fit space-y-5 rounded-card border border-line bg-pearl p-6 lg:sticky lg:top-24">
        <h2 className="text-h3">Summary</h2>
        <FreeShippingProgress subtotalPaise={cart.data.subtotalPaise} thresholdPaise={cart.data.freeShippingThresholdPaise} />
        <CartTotals data={cart.data} />
        {blocked ? (
          <>
            <Button disabled className="w-full" aria-describedby="cart-page-blocked">
              Checkout
            </Button>
            <p id="cart-page-blocked" className="text-sm font-semibold text-cherry">
              Remove sold-out items or choose another option to continue.
            </p>
          </>
        ) : (
          <ButtonLink href="/checkout" className="w-full">
            Checkout
          </ButtonLink>
        )}
        <ButtonLink href="/shop" variant="link" className="w-full">
          Continue shopping
        </ButtonLink>
      </aside>
    </div>
  );
}
