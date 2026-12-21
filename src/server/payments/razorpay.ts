import "server-only";

import Razorpay from "razorpay";

/**
 * Thin wrapper around the Razorpay Node SDK. Secrets are read on the server
 * only; the key id is the only value ever sent to the browser.
 */

export class PaymentsNotConfiguredError extends Error {
  constructor() {
    super("Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.");
  }
}

export function razorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";
  return { keyId, keySecret, webhookSecret, configured: keyId !== "" && keySecret !== "", testMode: keyId.startsWith("rzp_test_") };
}

let client: Razorpay | null = null;
function rz(): Razorpay {
  const cfg = razorpayConfig();
  if (!cfg.configured) throw new PaymentsNotConfiguredError();
  client ??= new Razorpay({ key_id: cfg.keyId, key_secret: cfg.keySecret });
  return client;
}

export interface ProviderPayment {
  id: string;
  orderId: string | null;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  amountPaise: number;
  currency: string;
  method: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

type RawPayment = {
  id: string;
  order_id?: string | null;
  status: string;
  amount: number | string;
  currency: string;
  method?: string | null;
  error_code?: string | null;
  error_description?: string | null;
};

export function toProviderPayment(p: RawPayment): ProviderPayment {
  return {
    id: p.id,
    orderId: p.order_id ?? null,
    status: p.status as ProviderPayment["status"],
    amountPaise: Number(p.amount),
    currency: p.currency,
    method: p.method ?? null,
    errorCode: p.error_code ?? null,
    errorDescription: p.error_description ?? null,
  };
}

export async function createProviderOrder(input: { amountPaise: number; receipt: string; orderId: string }) {
  const order = await rz().orders.create({
    amount: input.amountPaise,
    currency: "INR",
    receipt: input.receipt,
    notes: { prettywe_order_id: input.orderId },
  });
  return { id: order.id, amountPaise: Number(order.amount) };
}

export async function fetchPayment(paymentId: string): Promise<ProviderPayment> {
  return toProviderPayment((await rz().payments.fetch(paymentId)) as unknown as RawPayment);
}

export async function capturePayment(paymentId: string, amountPaise: number): Promise<ProviderPayment> {
  return toProviderPayment((await rz().payments.capture(paymentId, amountPaise, "INR")) as unknown as RawPayment);
}

export async function fetchOrderPayments(providerOrderId: string): Promise<ProviderPayment[]> {
  const res = (await rz().orders.fetchPayments(providerOrderId)) as unknown as { items: RawPayment[] };
  return res.items.map(toProviderPayment);
}

export async function refundPayment(paymentId: string, amountPaise: number, reason: string) {
  const refund = await rz().payments.refund(paymentId, { amount: amountPaise, notes: { reason } });
  return { id: refund.id, status: refund.status };
}
