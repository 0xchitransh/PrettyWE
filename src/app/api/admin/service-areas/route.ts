import { z } from "zod";
import { serviceAreaSchema } from "@/lib/admin-schema";
import { adminMutation } from "@/server/auth/admin-guard";
import { requireAdmin } from "@/server/auth/session";
import { json, readJson } from "@/server/http";
import { deleteServiceArea, listServiceAreas, upsertServiceArea } from "@/server/services/admin";
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  return json({ areas: await listServiceAreas() });
}
export async function PUT(request: Request) {
  const auth = await adminMutation(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, serviceAreaSchema);
  if (!body.ok) return body.response;
  return json({ area: await upsertServiceArea(body.data) });
}
export async function DELETE(request: Request) {
  const auth = await adminMutation(request);
  if (!auth.ok) return auth.response;
  const prefix = z.string().regex(/^[1-9]\d{0,5}$/).safeParse(new URL(request.url).searchParams.get("prefix"));
  if (!prefix.success) return json({ error: "Invalid prefix." }, 422);
  return (await deleteServiceArea(prefix.data)) ? json({ ok: true }) : json({ error: "Not found." }, 404);
}
