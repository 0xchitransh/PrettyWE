import { savedAddressSchema } from "@/lib/auth-schema";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { guard, json, readJson } from "@/server/http";
export async function PUT(request: Request, ctx: RouteContext<"/api/account/addresses/[id]">) {
  const blocked = guard(request, "address", 30);
  if (blocked) return blocked;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const body = await readJson(request, savedAddressSchema);
  if (!body.ok) return body.response;
  const userId = auth.user.id;
  const address = await db.$transaction(async (tx) => {
    const own = await tx.address.findFirst({ where: { id, userId } });
    if (!own) return null;
    if (body.data.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.address.update({ where: { id }, data: { ...body.data, isDefault: body.data.isDefault || own.isDefault } });
  });
  return address ? json({ address }) : json({ error: "Address not found." }, 404);
}
export async function DELETE(request: Request, ctx: RouteContext<"/api/account/addresses/[id]">) {
  const blocked = guard(request, "address", 30);
  if (blocked) return blocked;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const userId = auth.user.id;
  const removed = await db.$transaction(async (tx) => {
    const own = await tx.address.findFirst({ where: { id, userId } });
    if (!own) return false;
    await tx.address.delete({ where: { id } });
    if (own.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
    return true;
  });
  return removed ? json({ ok: true }) : json({ error: "Address not found." }, 404);
}
