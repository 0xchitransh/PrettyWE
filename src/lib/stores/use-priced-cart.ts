"use client";

import { useEffect, useState } from "react";
import type { PricedLine } from "@/server/services/catalog";
import type { Paise } from "@/lib/money";
import { useCartItems, type CartItem } from "./cart-store";

export interface PricedCart {
  lines: PricedLine[];
  subtotalPaise: Paise;
  savingsPaise: Paise;
  freeShippingThresholdPaise: Paise | null;
  shippingNote: string;
}

type State =
  | { status: "idle" | "loading"; data: PricedCart | null; key: string }
  | { status: "error"; data: PricedCart | null; key: string };

const keyOf = (items: CartItem[]) => items.map((i) => `${i.sku}:${i.quantity}`).join("|");

/** Asks the server to price the cart whenever its contents change. */
export function usePricedCart(enabled = true) {
  const items = useCartItems();
  const key = keyOf(items);
  const [state, setState] = useState<State>({ status: "idle", data: null, key: "" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!enabled || items.length === 0) return;
    const controller = new AbortController();
    fetch("/api/cart/price", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Pricing failed: ${res.status}`);
        const data = (await res.json()) as PricedCart;
        setState({ status: "idle", data, key });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.error(err);
        setState((s) => ({ status: "error", data: s.data, key }));
      });
    return () => controller.abort();
    // `key` captures every change to `items`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, retry]);

  const empty = items.length === 0;
  const fresh = state.key === key;
  return {
    items,
    empty,
    data: empty ? null : state.data,
    loading: !empty && enabled && !fresh,
    error: !empty && fresh && state.status === "error",
    retry: () => setRetry((n) => n + 1),
  };
}
