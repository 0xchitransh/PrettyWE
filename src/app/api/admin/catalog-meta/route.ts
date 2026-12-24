import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { json } from "@/server/http";
/** Categories and collections, for the new-product form. */
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const [categories, collections] = await Promise.all([
    db.category.findMany({ orderBy: [{ group: "asc" }, { sortOrder: "asc" }], select: { slug: true, name: true, group: true } }),
    db.collection.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
  ]);
  return json({ categories, collections });
}
