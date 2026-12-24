import { requireAdmin } from "@/server/auth/session";
import { json } from "@/server/http";
import { dashboardStats } from "@/server/services/admin";
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  return json(await dashboardStats());
}
