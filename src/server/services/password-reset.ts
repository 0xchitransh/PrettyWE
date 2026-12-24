import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { site } from "@/config/site";
import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { sendPasswordReset } from "@/server/email";
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const TTL_MINUTES = 60;
/** Emails a reset link if the account exists. Callers must respond identically either way. */
export async function requestPasswordReset(email: string, origin: string): Promise<void> {
  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (!user) return;
  const token = randomBytes(32).toString("base64url");
  await db.$transaction([
    db.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    db.passwordReset.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TTL_MINUTES * 60_000) } }),
  ]);
  const url = `${origin}/account/reset?token=${token}`;
  const sent = await sendPasswordReset(user.email, user.name, url);
  if (!sent.sent) {
    console.warn(`[auth] reset email not sent for ${user.id}: ${sent.reason}`);
    // Only in development, so a developer can finish the flow without an email provider.
    if (process.env.NODE_ENV !== "production") console.warn(`[auth] DEV ONLY reset link: ${url}`);
  }
}
/** Sets a new password if the token is valid, unused and unexpired. Ends all sessions. */
export async function resetPassword(token: string, password: string): Promise<boolean> {
  const hash = await hashPassword(password);
  return db.$transaction(async (tx) => {
    // Single-use: the conditional update succeeds for exactly one caller.
    const claimed = await tx.passwordReset.updateMany({ where: { tokenHash: sha256(token), usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) return false;
    const row = await tx.passwordReset.findUniqueOrThrow({ where: { tokenHash: sha256(token) } });
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash: hash } });
    await tx.session.deleteMany({ where: { userId: row.userId } });
    return true;
  });
}
export const siteOrigin = () => site.url.replace(/\/$/, "");
