import { requireUser } from "@/server/auth/session";
import { json } from "@/server/http";
import { listUserOrders } from "@/server/services/account-orders";
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  return json({ orders: await listUserOrders(auth.user.id) });
}
