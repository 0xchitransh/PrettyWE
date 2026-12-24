import { destroySession } from "@/server/auth/session";
import { json, sameOrigin } from "@/server/http";
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Forbidden." }, 403);
  await destroySession();
  return json({ ok: true });
}
