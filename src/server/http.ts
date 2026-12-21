import "server-only";

import { NextResponse } from "next/server";
import type { z } from "zod";

/**
 * Small helpers shared by route handlers: same-origin checks (CSRF defence),
 * bounded JSON parsing with Zod, and a per-instance rate limiter.
 */

export function json(data: unknown, init?: number | ResponseInit) {
  const base = typeof init === "number" ? { status: init } : (init ?? {});
  return NextResponse.json(data, { ...base, headers: { "Cache-Control": "no-store", ...(base.headers ?? {}) } });
}

/** Rejects cross-site state-changing requests. Browsers always send Origin on POST. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const o = new URL(origin);
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return o.host === host;
  } catch {
    return false;
  }
}

export async function readJson<T extends z.ZodType>(request: Request, schema: T, maxBytes = 16_000): Promise<{ ok: true; data: z.output<T> } | { ok: false; response: Response }> {
  const raw = await request.text();
  if (raw.length > maxBytes) return { ok: false, response: json({ error: "Request too large." }, 413) };
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { ok: false, response: json({ error: "Invalid request." }, 400) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 10).map((i) => ({ path: i.path.join("."), message: i.message }));
    return { ok: false, response: json({ error: "Please check the highlighted fields.", issues }, 422) };
  }
  return { ok: true, data: parsed.data };
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

// In-memory fixed-window limiter. It is per server instance, so on serverless
// hosting it slows abuse rather than strictly capping it; swap for a shared
// store (Redis/Upstash or Postgres) when traffic grows.
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterS: number } {
  const now = Date.now();
  if (buckets.size > 10_000) for (const [k, b] of buckets) if (b.resetAt < now) buckets.delete(k);
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterS: 0 };
  }
  b.count++;
  return { ok: b.count <= limit, retryAfterS: Math.ceil((b.resetAt - now) / 1000) };
}

export function tooMany(retryAfterS: number) {
  return json({ error: "Too many attempts. Please wait a moment and try again." }, { status: 429, headers: { "Retry-After": String(retryAfterS) } });
}

export function guard(request: Request, bucket: string, limit: number, windowMs = 60_000): Response | null {
  if (!sameOrigin(request)) return json({ error: "Forbidden." }, 403);
  const rl = rateLimit(`${bucket}:${clientIp(request)}`, limit, windowMs);
  return rl.ok ? null : tooMany(rl.retryAfterS);
}
