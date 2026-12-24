import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { json } from "@/server/http";
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const subscribers = await db.newsletterSubscriber.findMany({ orderBy: { consentedAt: "desc" }, take: 5000 });
  return json({ subscribers });
}
