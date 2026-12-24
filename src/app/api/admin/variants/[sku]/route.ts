import { variantPatchSchema } from "@/lib/admin-schema";
import { adminMutation } from "@/server/auth/admin-guard";
import { json, readJson } from "@/server/http";
import { updateVariant } from "@/server/services/admin";
/** Change price, MRP, stock (absolute or +/- adjustment) or availability for one SKU. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/variants/[sku]">) {
  const auth = await adminMutation(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, variantPatchSchema);
  if (!body.ok) return body.response;
  const { sku } = await ctx.params;
  const r = await updateVariant(decodeURIComponent(sku), body.data);
  return r.ok ? json(r) : json({ error: r.message }, r.status);
}
