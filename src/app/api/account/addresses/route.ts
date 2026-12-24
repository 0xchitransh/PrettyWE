import { savedAddressSchema } from "@/lib/auth-schema";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { guard, json, readJson } from "@/server/http";
const MAX_ADDRESSES = 10;
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const addresses = await db.address.findMany({ where: { userId: auth.user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return json({ addresses });
}
export async function POST(request: Request) {
  const blocked = guard(request, "address", 30);
  if (blocked) return blocked;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const body = await readJson(request, savedAddressSchema);
  if (!body.ok) return body.response;
  const userId = auth.user.id;
  const count = await db.address.count({ where: { userId } });
  if (count >= MAX_ADDRESSES) return json({ error: `You can save up to ${MAX_ADDRESSES} addresses.` }, 409);
  const address = await db.$transaction(async (tx) => {
    const makeDefault = body.data.isDefault || count === 0;
    if (makeDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.address.create({ data: { ...body.data, userId, isDefault: makeDefault } });
  });
  return json({ address }, 201);
}
