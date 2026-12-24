import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { guard, json, readJson } from "@/server/http";
import { requestReturn } from "@/server/services/account-orders";
const schema = z.object({ reason: z.string().trim().min(3, "Please tell us why.").max(500) });
export async function POST(request: Request, ctx: RouteContext<"/api/account/orders/[id]/return">) {
  const blocked = guard(request, "return", 10);
  if (blocked) return blocked;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const body = await readJson(request, schema);
  if (!body.ok) return body.response;
  const { id } = await ctx.params;
  const r = await requestReturn(auth.user.id, id, body.data.reason);
  return r.ok ? json({ ok: true }) : json({ error: r.message }, r.status);
}
