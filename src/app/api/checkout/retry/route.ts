import { z } from "zod";
import { guard, json, readJson } from "@/server/http";
import { retryPayment } from "@/server/services/checkout";

const schema = z.object({
  orderId: z.string().min(1).max(40),
  token: z.string().min(10).max(100),
  /** Set when Razorpay Checkout reported a failed attempt; verified with Razorpay before use. */
  failedPaymentId: z.string().max(64).optional(),
});

/** Records a failed attempt (after checking with Razorpay) and returns a fresh payment payload. */
export async function POST(request: Request) {
  const blocked = guard(request, "retry", 20);
  if (blocked) return blocked;
  const body = await readJson(request, schema);
  if (!body.ok) return body.response;
  const result = await retryPayment(body.data.orderId, body.data.token, body.data.failedPaymentId);
  return json(result, result.ok ? 200 : 409);
}
