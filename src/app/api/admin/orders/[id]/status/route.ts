import { transitionSchema } from "@/lib/admin-schema";
import { adminMutation } from "@/server/auth/admin-guard";
import { json, readJson } from "@/server/http";
import { transitionOrder } from "@/server/services/admin";
/** Moves an order along its lifecycle (pack, ship, deliver, cancel, return, refund). */
export async function POST(request: Request, ctx: RouteContext<"/api/admin/orders/[id]/status">) {
  const auth = await adminMutation(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, transitionSchema);
  if (!body.ok) return body.response;
  const { id } = await ctx.params;
  const r = await transitionOrder(id, body.data, auth.user.id);
  return r.ok ? json(r) : json({ error: r.message }, r.status);
}
