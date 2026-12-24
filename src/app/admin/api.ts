"use client";
import { useEffect, useState } from "react";
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; issues: Record<string, string> };
export async function api<T = unknown>(url: string, init?: { method?: string; body?: unknown }): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: init?.method ?? "GET",
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string; issues?: { path: string; message: string }[] };
    if (!res.ok) return { ok: false, error: data.error ?? "Something went wrong.", issues: Object.fromEntries((data.issues ?? []).map((i) => [i.path, i.message])) };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Couldn't reach the server.", issues: {} };
  }
}
/** Fetches on mount and whenever `url` changes or `reload()` is called. Keeps showing old data while refetching. */
export function useFetch<T>(url: string) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    void api<T>(url).then((r) => {
      if (live) setState(r.ok ? { data: r.data, loading: false } : { error: r.error, loading: false });
    });
    return () => {
      live = false;
    };
  }, [url, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}
/** Rupees typed by a person to integer paise. Returns NaN for junk. */
export const toPaise = (rupees: string): number => Math.round(Number(rupees) * 100);
export const fromPaise = (paise: number): string => (paise / 100).toString();
