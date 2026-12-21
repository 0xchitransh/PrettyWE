import { NextResponse, type NextRequest } from "next/server";
import { clientIp, rateLimit, tooMany } from "@/server/http";
import { checkPincode } from "@/server/services/shipping";

export async function GET(request: NextRequest) {
  const rl = rateLimit(`pincode:${clientIp(request)}`, 30, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfterS);
  const code = (request.nextUrl.searchParams.get("code") ?? "").slice(0, 6);
  return NextResponse.json(await checkPincode(code), { headers: { "Cache-Control": "no-store" } });
}
