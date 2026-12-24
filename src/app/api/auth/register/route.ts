import { Prisma } from "@/generated/prisma/client";
import { registerSchema } from "@/lib/auth-schema";
import { hashPassword } from "@/server/auth/password";
import { createSession } from "@/server/auth/session";
import { db } from "@/server/db";
import { guard, json, readJson } from "@/server/http";
export async function POST(request: Request) {
  const blocked = guard(request, "register", 5, 10 * 60_000);
  if (blocked) return blocked;
  const body = await readJson(request, registerSchema);
  if (!body.ok) return body.response;
  const { name, email, password, phone } = body.data;
  try {
    const user = await db.user.create({
      data: { name, email, phone: phone ?? null, passwordHash: await hashPassword(password) },
      select: { id: true, email: true, name: true, phone: true, role: true },
    });
    await createSession(user.id);
    return json({ user }, 201);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return json({ error: "An account with this email already exists. Please sign in." }, 409);
    }
    throw e;
  }
}
