"use client";

import { z } from "zod";
import { createLocalStore } from "./local-store";

export const MAX_QTY = 10;
export const MAX_LINES = 40;

const cartSchema = z
  .array(
    z.object({
      sku: z.string().min(1).max(64),
      quantity: z.number().int().min(1).max(MAX_QTY),
    }),
  )
  .max(MAX_LINES);

export type CartItem = z.infer<typeof cartSchema>[number];

const EMPTY: CartItem[] = [];
const store = createLocalStore<CartItem[]>("pw-cart-v1", cartSchema, EMPTY);

export const useCartItems = store.useValue;

export function cartCount(items: CartItem[]): number {
  return items.reduce((n, i) => n + i.quantity, 0);
}

export function addToCart(sku: string, quantity = 1) {
  const items = store.get();
  const existing = items.find((i) => i.sku === sku);
  if (existing) {
    store.set(items.map((i) => (i.sku === sku ? { ...i, quantity: Math.min(MAX_QTY, i.quantity + quantity) } : i)));
  } else if (items.length < MAX_LINES) {
    store.set([...items, { sku, quantity: Math.min(MAX_QTY, Math.max(1, quantity)) }]);
  }
}

export function setQuantity(sku: string, quantity: number) {
  if (quantity <= 0) return removeFromCart(sku);
  store.set(store.get().map((i) => (i.sku === sku ? { ...i, quantity: Math.min(MAX_QTY, quantity) } : i)));
}

export function changeVariant(oldSku: string, newSku: string) {
  if (oldSku === newSku) return;
  const items = store.get();
  const moving = items.find((i) => i.sku === oldSku);
  if (!moving) return;
  const target = items.find((i) => i.sku === newSku);
  const rest = items.filter((i) => i.sku !== oldSku && i.sku !== newSku);
  const quantity = Math.min(MAX_QTY, moving.quantity + (target?.quantity ?? 0));
  const index = items.findIndex((i) => i.sku === oldSku);
  rest.splice(Math.min(index, rest.length), 0, { sku: newSku, quantity });
  store.set(rest);
}

export function removeFromCart(sku: string) {
  store.set(store.get().filter((i) => i.sku !== sku));
}

/** Empties the bag after a successful order. */
export function clearCart() {
  store.set([]);
}
