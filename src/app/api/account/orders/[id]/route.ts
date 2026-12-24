import { requireUser } from "@/server/auth/session";
import { json } from "@/server/http";
import { getUserOrder } from "@/server/services/account-orders";
export async function GET(_request: Request, ctx: RouteContext<"/api/account/orders/[id]">) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const order = await getUserOrder(auth.user.id, id);
  return order ? json({ order }) : json({ error: "Order not found." }, 404);
}
