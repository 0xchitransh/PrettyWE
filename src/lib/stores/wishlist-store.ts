"use client";

import { z } from "zod";
import { createLocalStore } from "./local-store";

const MAX_ITEMS = 100;
const wishlistSchema = z.array(z.string().min(1).max(120)).max(MAX_ITEMS);

const EMPTY: string[] = [];
const store = createLocalStore<string[]>("pw-wishlist-v1", wishlistSchema, EMPTY);

/** Product slugs saved by a guest. Merged into the account when the guest signs in (see account-client). */
export const useWishlist = store.useValue;

export function toggleWishlist(slug: string): boolean {
  const list = store.get();
  if (list.includes(slug)) {
    store.set(list.filter((s) => s !== slug));
    return false;
  }
  store.set([slug, ...list].slice(0, MAX_ITEMS));
  return true;
}

export function removeFromWishlist(slug: string) {
  store.set(store.get().filter((s) => s !== slug));
}
/** Replaces the saved list (used after merging with the account's list on sign-in). */
export function setWishlist(slugs: string[]) {
  store.set(slugs.slice(0, MAX_ITEMS));
}
export function getWishlist(): string[] {
  return store.get();
}
