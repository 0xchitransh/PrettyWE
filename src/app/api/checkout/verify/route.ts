import { verifyPaymentSchema } from "@/lib/checkout-schema";
import { guard, json, readJson } from "@/server/http";
import { verifyCheckoutPayment } from "@/server/services/checkout";

/** Verifies the Razorpay Checkout signature, then confirms the payment with Razorpay's API. */
export async function POST(request: Request) {
  const blocked = guard(request, "verify", 20);
  if (blocked) return blocked;
  const body = await readJson(request, verifyPaymentSchema);
  if (!body.ok) return body.response;
  try {
    const result = await verifyCheckoutPayment(body.data);
    return json(result, result.ok ? 200 : 400);
  } catch (e) {
    console.error("[verify] error", e instanceof Error ? e.message : e);
    // The webhook and reconciliation job will still confirm a real payment.
    return json({ ok: false, code: "pending", message: "We're confirming your payment. This page will update shortly." }, 202);
  }
}
