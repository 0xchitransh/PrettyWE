import { resetSchema } from "@/lib/auth-schema";
import { guard, json, readJson } from "@/server/http";
import { resetPassword } from "@/server/services/password-reset";
export async function POST(request: Request) {
  const blocked = guard(request, "reset", 10, 10 * 60_000);
  if (blocked) return blocked;
  const body = await readJson(request, resetSchema);
  if (!body.ok) return body.response;
  const ok = await resetPassword(body.data.token, body.data.password);
  return ok ? json({ ok: true }) : json({ error: "This reset link is invalid or has expired. Please request a new one." }, 400);
}
