import { NextResponse, type NextRequest } from "next/server";
import { searchSuggestions } from "@/server/services/catalog";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  return NextResponse.json(
    { suggestions: await searchSuggestions(q) },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } },
  );
}
