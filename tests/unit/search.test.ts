import { describe, expect, it } from "vitest";
import { editDistance, matchScore, tokenize } from "@/lib/fuzzy";
import { parseCatalogQuery, serializeCatalogQuery } from "@/lib/catalog-query";

describe("fuzzy search", () => {
  const doc = tokenize("Pearl Drop Huggie Earrings Jewellery Gold");

  it("matches exact words, prefixes and plurals", () => {
    expect(matchScore("pearl", doc)).toBeGreaterThan(0);
    expect(matchScore("ear", doc)).toBeGreaterThan(0);
    expect(matchScore("earring", doc)).toBeGreaterThan(0);
  });

  it("tolerates small typos", () => {
    expect(matchScore("earings", doc)).toBeGreaterThan(0);
    expect(matchScore("jewelery", doc)).toBeGreaterThan(0);
    expect(matchScore("pearll", doc)).toBeGreaterThan(0);
  });

  it("requires every term to match", () => {
    expect(matchScore("pearl handbag", doc)).toBe(0);
  });

  it("counts adjacent transpositions as one edit", () => {
    expect(editDistance("bga", "bag")).toBe(1);
  });
});

describe("catalogue query", () => {
  it("parses untrusted params safely and drops junk", () => {
    const q = parseCatalogQuery({ size: "S,M,,M", minPrice: "-5", maxPrice: "999", sort: "evil", page: "0", inStock: "1" });
    expect(q.size).toEqual(["S", "M"]);
    expect(q.minPrice).toBeNull();
    expect(q.maxPrice).toBe(999);
    expect(q.sort).toBe("popular");
    expect(q.page).toBe(1);
    expect(q.inStock).toBe(true);
  });

  it("round-trips through the URL so filters survive refresh and sharing", () => {
    const q = parseCatalogQuery({ colour: "Blush,Berry", maxPrice: "1499", sort: "price-asc", page: "2" });
    const params = Object.fromEntries(new URLSearchParams(serializeCatalogQuery(q)));
    expect(parseCatalogQuery(params)).toEqual(q);
  });

  it("omits defaults from the URL", () => {
    expect(serializeCatalogQuery(parseCatalogQuery({}))).toBe("");
  });
});
