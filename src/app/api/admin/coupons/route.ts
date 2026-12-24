import { newCouponSchema } from "@/lib/admin-schema";
import { adminMutation } from "@/server/auth/admin-guard";
import { requireAdmin } from "@/server/auth/session";
import { json, readJson } from "@/server/http";
import { createCoupon, listCoupons } from "@/server/services/admin";
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  return json({ coupons: await listCoupons() });
}
export async function POST(request: Request) {
  const auth = await adminMutation(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, newCouponSchema);
  if (!body.ok) return body.response;
  const r = await createCoupon(body.data);
  return r.ok ? json(r, 201) : json({ error: r.message }, r.status);
}
