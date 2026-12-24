import "server-only";
import { guard } from "@/server/http";
import { requireAdmin, type AuthResult } from "./session";
/** Same-origin + rate limit (mutations) and admin role. Returns the admin, or the response to send. */
export async function adminMutation(request: Request, bucket = "admin", limit = 120): Promise<AuthResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const blocked = guard(request, bucket, limit);
  return blocked ? { ok: false, response: blocked } : auth;
}
