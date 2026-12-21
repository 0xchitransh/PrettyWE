import "server-only";

import type { Review } from "@/lib/catalog-types";

/**
 * Genuine, moderated customer reviews. Reviews arrive with verified orders in
 * V1.1; until then this returns nothing and review sections stay hidden.
 * Never seed fake reviews here.
 */
export async function listApprovedReviews(): Promise<Review[]> {
  return [];
}

export async function listProductReviews(productId: string): Promise<Review[]> {
  void productId;
  return [];
}
