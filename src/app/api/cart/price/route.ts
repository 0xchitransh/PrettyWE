import { NextResponse } from "next/server";
import { z } from "zod";
import { business } from "@/config/business";
import { MAX_QTY_PER_LINE, priceLines } from "@/server/services/catalog";

const bodySchema = z.object({
  items: z
    .array(
      z.object({
        sku: z.string().min(1).max(64),
        quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE),
      }),
    )
    .max(40),
});

/**
 * Prices a guest cart. The browser sends SKUs and quantities only; every
 * amount in the response is computed here from server data.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 8_000) return NextResponse.json({ error: "Cart is too large." }, { status: 413 });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "Invalid cart." }, { status: 400 });

  const lines = await priceLines(parsed.data.items);
  const subtotalPaise = lines.reduce((sum, l) => sum + l.lineTotalPaise, 0);
  const mrpTotalPaise = lines.reduce((sum, l) => sum + (l.issue === "unavailable" ? 0 : l.mrpPaise * l.quantity), 0);
  const threshold = business.shipping.freeShippingThresholdPaise;

  return NextResponse.json(
    {
      lines,
      subtotalPaise,
      savingsPaise: Math.max(0, mrpTotalPaise - subtotalPaise),
      freeShippingThresholdPaise: threshold,
      // Shipping is calculated at checkout from the delivery pincode (Phase 3).
      shippingNote: "Shipping is calculated at checkout.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
