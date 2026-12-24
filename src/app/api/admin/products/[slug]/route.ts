import { productPatchSchema } from "@/lib/admin-schema";
import { adminMutation } from "@/server/auth/admin-guard";
import { json, readJson } from "@/server/http";
import { updateProduct } from "@/server/services/admin";
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/products/[slug]">) {
  const auth = await adminMutation(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, productPatchSchema, 32_000);
  if (!body.ok) return body.response;
  const { slug } = await ctx.params;
  const r = await updateProduct(slug, body.data);
  return r.ok ? json(r) : json({ error: r.message }, r.status);
}
