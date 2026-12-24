import { loginSchema } from "@/lib/auth-schema";
import { dummyHash, verifyPassword } from "@/server/auth/password";
import { createSession } from "@/server/auth/session";
import { db } from "@/server/db";
import { guard, json, rateLimit, readJson, tooMany } from "@/server/http";
export async function POST(request: Request) {
  const blocked = guard(request, "login", 10, 10 * 60_000);
  if (blocked) return blocked;
  const body = await readJson(request, loginSchema);
  if (!body.ok) return body.response;
  const { email, password } = body.data;
  // Per-account limit, so a botnet can't guess one password across many IPs.
  const rl = rateLimit(`login-email:${email}`, 10, 10 * 60_000);
  if (!rl.ok) return tooMany(rl.retryAfterS);
  const user = await db.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !valid) return json({ error: "Email or password is incorrect." }, 401);
  await createSession(user.id);
  return json({ user: { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role } });
}
