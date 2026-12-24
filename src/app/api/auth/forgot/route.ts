import { forgotSchema } from "@/lib/auth-schema";
import { guard, json, rateLimit, readJson, tooMany } from "@/server/http";
import { requestPasswordReset, siteOrigin } from "@/server/services/password-reset";
export async function POST(request: Request) {
  const blocked = guard(request, "forgot", 5, 10 * 60_000);
  if (blocked) return blocked;
  const body = await readJson(request, forgotSchema);
  if (!body.ok) return body.response;
  const rl = rateLimit(`forgot-email:${body.data.email}`, 3, 60 * 60_000);
  if (!rl.ok) return tooMany(rl.retryAfterS);
  try {
    // The link always uses our configured site URL, never the request's Host header.
    await requestPasswordReset(body.data.email, siteOrigin());
  } catch (e) {
    console.error("[auth] reset request failed", e instanceof Error ? e.message : e);
  }
  return json({ ok: true, message: "If an account exists for that email, we've sent a link to reset the password." });
}
