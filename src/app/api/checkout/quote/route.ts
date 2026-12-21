import { previewSchema } from "@/lib/checkout-schema";
import { guard, json, readJson } from "@/server/http";
import { quote } from "@/server/services/checkout";
import { checkPincode } from "@/server/services/shipping";

/** Server-side price preview for the checkout summary (no stock is reserved). */
export async function POST(request: Request) {
  const blocked = guard(request, "quote", 60);
  if (blocked) return blocked;
  const body = await readJson(request, previewSchema);
  if (!body.ok) return body.response;

  const [q, pin] = await Promise.all([
    quote(body.data.items, body.data.couponCode, body.data.email),
    body.data.pincode.length === 6 ? checkPincode(body.data.pincode) : Promise.resolve(null),
  ]);
  if (!q.ok) return json(q, 503);
  return json({ ...q.quote, pincode: pin });
}
