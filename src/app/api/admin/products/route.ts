import { z } from "zod";
import { newProductSchema } from "@/lib/admin-schema";
import { adminMutation } from "@/server/auth/admin-guard";
import { requireAdmin } from "@/server/auth/session";
import { json, readJson } from "@/server/http";
import { createProduct, listProducts } from "@/server/services/admin";
const query = z.object({ status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(), q: z.string().max(80).optional(), page: z.coerce.number().int().min(1).max(10_000).optional() });
export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return json({ error: "Invalid filters." }, 422);
  return json(await listProducts(parsed.data));
}
export async function POST(request: Request) {
  const auth = await adminMutation(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, newProductSchema, 64_000);
  if (!body.ok) return body.response;
  const r = await createProduct(body.data);
  return r.ok ? json(r, 201) : json({ error: r.message }, r.status);
}
