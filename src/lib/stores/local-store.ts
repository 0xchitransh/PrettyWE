"use client";

import { useSyncExternalStore } from "react";
import type { z } from "zod";

/**
 * A tiny localStorage-backed store for guest state (cart, wishlist).
 * - Validates whatever is in storage, because it is user-editable.
 * - Syncs across tabs through the `storage` event.
 * - Renders the server snapshot during hydration, so there is no mismatch.
 */
export function createLocalStore<T>(key: string, schema: z.ZodType<T>, empty: T) {
  let cache: T = empty;
  let loaded = false;
  const listeners = new Set<() => void>();

  function read(): T {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return empty;
      const parsed = schema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : empty;
    } catch {
      return empty;
    }
  }

  function emit() {
    for (const l of listeners) l();
  }

  function getSnapshot(): T {
    if (!loaded) {
      cache = read();
      loaded = true;
    }
    return cache;
  }

  function set(next: T) {
    cache = next;
    loaded = true;
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage can be full or blocked (private mode). Keep the in-memory value.
    }
    emit();
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        cache = read();
        emit();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  function useValue(): T {
    return useSyncExternalStore(subscribe, getSnapshot, () => empty);
  }

  return { get: getSnapshot, set, useValue };
}
