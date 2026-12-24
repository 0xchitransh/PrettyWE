import { getSessionUser } from "@/server/auth/session";
import { json } from "@/server/http";
export async function GET() {
  return json({ user: await getSessionUser() });
}
