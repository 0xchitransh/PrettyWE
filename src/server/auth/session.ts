import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { UserRole } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { json } from "@/server/http";
/**
 * Database-backed sessions. The cookie holds a random token; only its SHA-256
 * is stored, so a leaked database can't be used to hijack sessions.
 */
export const SESSION_COOKIE = "pw_session";
const SESSION_DAYS = 30;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: UserRole;
}
export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.create({ data: { tokenHash: sha256(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}
export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}
/** The signed-in user for this request, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    select: { expiresAt: true, user: { select: { id: true, email: true, name: true, phone: true, role: true } } },
  });
  if (!s || s.expiresAt < new Date()) return null;
  return s.user;
}
export async function deleteExpiredSessions(): Promise<number> {
  return (await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })).count;
}
export type AuthResult = { ok: true; user: SessionUser } | { ok: false; response: Response };
export async function requireUser(): Promise<AuthResult> {
  const user = await getSessionUser();
  return user ? { ok: true, user } : { ok: false, response: json({ error: "Please sign in." }, 401) };
}
export async function requireAdmin(): Promise<AuthResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, response: json({ error: "Please sign in." }, 401) };
  if (user.role !== "ADMIN") return { ok: false, response: json({ error: "Forbidden." }, 403) };
  return { ok: true, user };
}

/** Signs the user out everywhere except (optionally) the current browser. */
export async function revokeSessions(userId: string, keepCurrent = false): Promise<void> {
  const token = keepCurrent ? (await cookies()).get(SESSION_COOKIE)?.value : undefined;
  await db.session.deleteMany({ where: { userId, ...(token ? { tokenHash: { not: sha256(token) } } : {}) } });
}
