import { NextResponse } from "next/server";
import { z } from "zod";
import { getSummariesBySlugs } from "@/server/services/catalog";

const bodySchema = z.object({ slugs: z.array(z.string().min(1).max(120)).max(100) });

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  return NextResponse.json(
    { items: await getSummariesBySlugs(parsed.data.slugs) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
