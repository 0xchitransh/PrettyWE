import { requireAdmin } from "@/server/auth/session";
import { json } from "@/server/http";
import { getOrderDetail } from "@/server/services/admin";
export async function GET(_request: Request, ctx: RouteContext<"/api/admin/orders/[id]">) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const order = await getOrderDetail(id);
  return order ? json({ order }) : json({ error: "Order not found." }, 404);
}
