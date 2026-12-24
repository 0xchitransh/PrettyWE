import { changePasswordSchema } from "@/lib/auth-schema";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { requireUser, revokeSessions } from "@/server/auth/session";
import { db } from "@/server/db";
import { guard, json, rateLimit, readJson, tooMany } from "@/server/http";
export async function POST(request: Request) {
  const blocked = guard(request, "change-password", 10, 10 * 60_000);
  if (blocked) return blocked;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const rl = rateLimit(`change-password:${auth.user.id}`, 5, 10 * 60_000);
  if (!rl.ok) return tooMany(rl.retryAfterS);
  const body = await readJson(request, changePasswordSchema);
  if (!body.ok) return body.response;
  const user = await db.user.findUniqueOrThrow({ where: { id: auth.user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(body.data.current, user.passwordHash))) return json({ error: "Your current password is incorrect." }, 400);
  await db.user.update({ where: { id: auth.user.id }, data: { passwordHash: await hashPassword(body.data.next) } });
  await revokeSessions(auth.user.id, true);
  return json({ ok: true });
}
