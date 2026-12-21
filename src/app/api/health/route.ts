import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { razorpayConfig } from "@/server/payments/razorpay";

/** Liveness + readiness for the host's health checks. Reveals no secrets. */
export async function GET() {
  let database = false;
  try {
    await db.$queryRaw`SELECT 1`;
    database = true;
  } catch {
    database = false;
  }
  const rz = razorpayConfig();
  return NextResponse.json(
    { ok: database, database, payments: rz.configured ? (rz.testMode ? "test" : "live") : "not_configured", webhook: rz.webhookSecret !== "" },
    { status: database ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
