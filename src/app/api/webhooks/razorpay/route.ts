import { NextResponse } from "next/server";
import { razorpayConfig } from "@/server/payments/razorpay";
import { verifyWebhookSignature } from "@/server/payments/signatures";
import { handleRazorpayEvent } from "@/server/services/webhooks";

/**
 * Razorpay webhook. The signature is checked against the RAW body before
 * anything is parsed. Configure in Razorpay Dashboard > Webhooks with events:
 * payment.captured, payment.failed, payment.authorized, order.paid, refund.processed.
 */
export async function POST(request: Request) {
  const { webhookSecret } = razorpayConfig();
  if (!webhookSecret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const rawBody = await request.text();
  if (rawBody.length > 256_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const outcome = await handleRazorpayEvent(rawBody, request.headers.get("x-razorpay-event-id"));
  return NextResponse.json(outcome.body, { status: outcome.status });
}
