import { couponPatchSchema } from "@/lib/admin-schema";
import { adminMutation } from "@/server/auth/admin-guard";
import { json, readJson } from "@/server/http";
import { updateCoupon } from "@/server/services/admin";
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/coupons/[id]">) {
  const auth = await adminMutation(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, couponPatchSchema);
  if (!body.ok) return body.response;
  const { id } = await ctx.params;
  const r = await updateCoupon(id, body.data);
  return r.ok ? json(r) : json({ error: r.message }, r.status);
}
