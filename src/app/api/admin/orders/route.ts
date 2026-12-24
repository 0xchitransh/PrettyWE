import { z } from "zod";
import { orderStatusFilter } from "@/lib/admin-schema";
import { requireAdmin } from "@/server/auth/session";
import { json } from "@/server/http";
import { listOrders } from "@/server/services/admin";
const query = z.object({ status: orderStatusFilter.optional(), q: z.string().max(80).optional(), page: z.coerce.number().int().min(1).max(10_000).optional() });
export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return json({ error: "Invalid filters." }, 422);
  return json(await listOrders(parsed.data));
}
