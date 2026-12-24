import { checkoutInputSchema } from "@/lib/checkout-schema";
import { getSessionUser } from "@/server/auth/session";
import { guard, json, readJson } from "@/server/http";
import { placeOrder } from "@/server/services/checkout";

/** Places an order: validates, prices on the server, reserves stock, creates the Razorpay order. */
export async function POST(request: Request) {
  const blocked = guard(request, "checkout", 10);
  if (blocked) return blocked;
  const body = await readJson(request, checkoutInputSchema);
  if (!body.ok) return body.response;

  const user = await getSessionUser();
  const result = await placeOrder(body.data, { userId: user?.id ?? null });
  if (!result.ok) {
    const status = result.code === "checkout_closed" || result.code === "payment_unavailable" ? 503 : 409;
    return json(result, status);
  }
  return json(result, 201);
}
