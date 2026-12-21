import "server-only";

import { business } from "@/config/business";
import { PINCODE_RE } from "@/lib/checkout-schema";
import { db } from "@/server/db";
import type { ShippingRule } from "./pricing";

export type PincodeResult =
  | { serviceable: true; etaDays: [number, number] | null; codAllowed: boolean }
  | { serviceable: false; reason: "invalid" | "not_serviceable" };

/**
 * Serviceability comes from the ServiceArea table (longest prefix wins). If the
 * owner chooses to ship everywhere (SHIP_TO_ALL_PINCODES=true), any valid
 * pincode is accepted but no delivery estimate is promised.
 */
export async function checkPincode(pincode: string): Promise<PincodeResult> {
  if (!PINCODE_RE.test(pincode)) return { serviceable: false, reason: "invalid" };
  const prefixes = Array.from({ length: 6 }, (_, i) => pincode.slice(0, i + 1));
  const areas = await db.serviceArea.findMany({ where: { prefix: { in: prefixes } } });
  const best = areas.sort((a, b) => b.prefix.length - a.prefix.length)[0];
  if (best) return { serviceable: true, etaDays: [best.etaMinDays, best.etaMaxDays], codAllowed: best.codAllowed };
  if (business.shipping.shipToAllPincodes) return { serviceable: true, etaDays: null, codAllowed: false };
  return { serviceable: false, reason: "not_serviceable" };
}

/** Null when the owner hasn't set a shipping fee; checkout stays closed until then. */
export function shippingRule(): ShippingRule | null {
  const fee = business.shipping.flatShippingFeePaise;
  if (fee == null) return null;
  return { flatFeePaise: fee, freeThresholdPaise: business.shipping.freeShippingThresholdPaise };
}
