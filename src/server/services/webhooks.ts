import "server-only";

import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { razorpayGateway, type PaymentGateway } from "@/server/payments/gateway";
import { toProviderPayment } from "@/server/payments/razorpay";
import { confirmPayment, markPaymentFailed } from "./checkout";

type RawPayment = Parameters<typeof toProviderPayment>[0];

interface RazorpayEvent {
  event: string;
  payload: {
    payment?: { entity: RawPayment };
    order?: { entity: { id: string } };
    refund?: { entity: { id: string; payment_id: string; status: string } };
  };
}

export type WebhookOutcome = { status: number; body: Record<string, unknown> };

/**
 * Handles a webhook whose signature has ALREADY been verified against the raw body.
 * Idempotent on x-razorpay-event-id: a processed event is acknowledged and skipped.
 * If processing fails, the event stays unprocessed and Razorpay's retry runs it again.
 */
export async function handleRazorpayEvent(rawBody: string, eventIdHeader: string | null, gateway: PaymentGateway = razorpayGateway): Promise<WebhookOutcome> {
  let event: RazorpayEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayEvent;
  } catch {
    return { status: 400, body: { error: "Invalid JSON" } };
  }
  const payloadSha256 = createHash("sha256").update(rawBody).digest("hex");
  const eventId = eventIdHeader || `sha256:${payloadSha256}`;

  let record;
  try {
    record = await db.webhookEvent.create({ data: { provider: "razorpay", eventId, type: event.event, payloadSha256 } });
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    record = await db.webhookEvent.findUniqueOrThrow({ where: { eventId } });
    if (record.processedAt) return { status: 200, body: { ok: true, duplicate: true } };
  }

  try {
    const entity = event.payload.payment?.entity;
    switch (event.event) {
      case "payment.captured":
      case "order.paid":
        if (entity) await confirmPayment(toProviderPayment(entity), "WEBHOOK", gateway);
        break;
      case "payment.authorized":
        // Only matters when auto-capture is off on the Razorpay account.
        if (entity) {
          const known = entity.order_id ? await db.payment.findUnique({ where: { providerOrderId: entity.order_id } }) : null;
          if (known && Number(entity.amount) === known.amountPaise) {
            const captured = await gateway.capturePayment(entity.id, known.amountPaise);
            await confirmPayment(captured, "WEBHOOK", gateway);
          }
        }
        break;
      case "payment.failed":
        if (entity) await markPaymentFailed(toProviderPayment(entity), "WEBHOOK");
        break;
      case "refund.processed": {
        const refund = event.payload.refund?.entity;
        if (refund) {
          await db.payment.updateMany({ where: { providerPaymentId: refund.payment_id }, data: { status: "REFUNDED", providerRefundId: refund.id } });
        }
        break;
      }
      default:
        break; // Acknowledge events we don't use.
    }
    await db.webhookEvent.update({ where: { id: record.id }, data: { processedAt: new Date(), error: null } });
    return { status: 200, body: { ok: true } };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[webhook] processing failed", { eventId, type: event.event, error: message });
    await db.webhookEvent.update({ where: { id: record.id }, data: { error: message.slice(0, 500) } });
    return { status: 500, body: { error: "Processing failed" } };
  }
}
