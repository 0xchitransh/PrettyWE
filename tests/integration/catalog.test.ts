import { beforeAll, describe, expect, it } from "vitest";
import { parseCatalogQuery } from "@/lib/catalog-query";
import { db } from "@/server/db";
import { priceLines, queryCatalog, searchSuggestions, listProducts } from "@/server/services/catalog";
import { resetDatabase } from "../support/db";

beforeAll(resetDatabase);

describe("catalogue from PostgreSQL", () => {
  it("loads every active demo product with variants", async () => {
    const products = await listProducts();
    expect(products.length).toBe(31);
    expect(products.every((p) => p.isDemo && p.variants.length > 0)).toBe(true);
  });

  it("filters by maximum price using variant prices", async () => {
    const r = await queryCatalog(parseCatalogQuery({ maxPrice: "499" }));
    expect(r.total).toBeGreaterThan(0);
    for (const item of r.items) expect(item.pricePaise).toBeLessThanOrEqual(49900);
  });

  it("sorts by price ascending", async () => {
    const r = await queryCatalog(parseCatalogQuery({ sort: "price-asc", inStock: "1" }));
    const prices = r.items.map((i) => i.pricePaise);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it("finds products despite typos", async () => {
    expect((await queryCatalog(parseCatalogQuery({ q: "earings" }))).total).toBeGreaterThan(0);
    expect((await searchSuggestions("scrunchy")).length).toBeGreaterThan(0);
  });
});

describe("priceLines (server is the source of truth)", () => {
  it("ignores unknown SKUs instead of trusting them", async () => {
    expect(await priceLines([{ sku: "FAKE-SKU", quantity: 1 }])).toEqual([]);
  });

  it("flags sold-out variants and charges nothing for them", async () => {
    const soldOut = await db.variant.findFirstOrThrow({ where: { stockOnHand: 0 } });
    const [line] = await priceLines([{ sku: soldOut.sku, quantity: 2 }]);
    expect(line.issue).toBe("unavailable");
    expect(line.lineTotalPaise).toBe(0);
  });

  it("caps quantity at available stock", async () => {
    const low = await db.variant.findFirstOrThrow({ where: { stockOnHand: { gt: 0, lt: 5 } } });
    const [line] = await priceLines([{ sku: low.sku, quantity: 9 }]);
    expect(line.quantity).toBe(low.stockOnHand);
    expect(line.issue).toBe("reduced");
    expect(line.lineTotalPaise).toBe(low.pricePaise * low.stockOnHand);
  });
});
