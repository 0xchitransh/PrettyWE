import { z } from "zod";

export const SORT_OPTIONS = [
  { value: "popular", label: "Popular" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

const many = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : v.split(",")))
  .transform((list) =>
    [...new Set(list.map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= 40))].slice(0, 20),
  );

const rupeeBound = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => {
    const raw = Array.isArray(v) ? v[0] : v;
    if (raw === undefined || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.floor(n) : null;
  });

const single = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (Array.isArray(v) ? v[0] : v));

/** Parses untrusted URL search params into a safe, normalised catalogue query. */
export const catalogQuerySchema = z.object({
  q: single.transform((v) => (v ?? "").trim().slice(0, 80)),
  category: many,
  size: many,
  colour: many,
  minPrice: rupeeBound,
  maxPrice: rupeeBound,
  inStock: single.transform((v) => v === "1" || v === "true"),
  sort: single.transform((v): SortValue =>
    SORT_OPTIONS.some((o) => o.value === v) ? (v as SortValue) : "popular",
  ),
  page: single.transform((v) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 500 ? n : 1;
  }),
});

export type CatalogQuery = z.output<typeof catalogQuerySchema>;

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function parseCatalogQuery(params: RawSearchParams): CatalogQuery {
  return catalogQuerySchema.parse(params);
}

/** Builds a query string, dropping defaults so URLs stay short and shareable. */
export function serializeCatalogQuery(query: Partial<CatalogQuery>): string {
  const sp = new URLSearchParams();
  if (query.q) sp.set("q", query.q);
  if (query.category?.length) sp.set("category", query.category.join(","));
  if (query.size?.length) sp.set("size", query.size.join(","));
  if (query.colour?.length) sp.set("colour", query.colour.join(","));
  if (query.minPrice != null) sp.set("minPrice", String(query.minPrice));
  if (query.maxPrice != null) sp.set("maxPrice", String(query.maxPrice));
  if (query.inStock) sp.set("inStock", "1");
  if (query.sort && query.sort !== "popular") sp.set("sort", query.sort);
  if (query.page && query.page > 1) sp.set("page", String(query.page));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const PAGE_SIZE = 12;
