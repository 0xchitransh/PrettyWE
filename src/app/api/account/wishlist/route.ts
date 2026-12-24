import { wishlistSyncSchema } from "@/lib/auth-schema";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { guard, json, readJson } from "@/server/http";
const MAX_ITEMS = 100;
async function currentSlugs(userId: string): Promise<string[]> {
  const items = await db.wishlistItem.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: { product: { select: { slug: true, status: true } } } });
  return items.filter((i) => i.product.status === "ACTIVE").map((i) => i.product.slug);
}
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  return json({ slugs: await currentSlugs(auth.user.id) });
}
/** Merges the browser's saved slugs into the account and returns the combined list. */
export async function PUT(request: Request) {
  const blocked = guard(request, "wishlist", 30);
  if (blocked) return blocked;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const body = await readJson(request, wishlistSyncSchema);
  if (!body.ok) return body.response;
  const userId = auth.user.id;
  const products = await db.product.findMany({ where: { slug: { in: body.data.slugs }, status: "ACTIVE" }, select: { id: true } });
  const have = await db.wishlistItem.count({ where: { userId } });
  const room = Math.max(0, MAX_ITEMS - have);
  await db.wishlistItem.createMany({ data: products.slice(0, room).map((p) => ({ userId, productId: p.id })), skipDuplicates: true });
  return json({ slugs: await currentSlugs(userId) });
}
export async function DELETE(request: Request) {
  const blocked = guard(request, "wishlist", 60);
  if (blocked) return blocked;
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) return json({ error: "Missing slug." }, 400);
  await db.wishlistItem.deleteMany({ where: { userId: auth.user.id, product: { slug } } });
  return json({ slugs: await currentSlugs(auth.user.id) });
}
