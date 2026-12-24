import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { deleteExpiredSessions } from "@/server/auth/session";
import { razorpayGateway } from "@/server/payments/gateway";
import { reconcile, releaseExpiredReservations } from "@/server/services/checkout";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Run every few minutes (Vercel Cron, GitHub Actions or any scheduler):
 * confirms captured payments whose webhook/browser callback was missed and
 * releases expired stock reservations.
 */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = razorpayGateway.isConfigured() ? await reconcile() : { checked: 0, confirmed: 0, released: await releaseExpiredReservations() };
  const sessionsRemoved = await deleteExpiredSessions();
  return NextResponse.json({ ...result, sessionsRemoved }, { headers: { "Cache-Control": "no-store" } });
}
