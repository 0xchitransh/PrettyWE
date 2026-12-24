import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import type {
  Badge,
  CatalogImage,
  Category,
  CategoryGroup,
  Collection,
  Colour,
  Product,
  ProductSummary,
  SizeGuideKey,
  Variant,
} from "@/lib/catalog-types";
import { PAGE_SIZE, type CatalogQuery } from "@/lib/catalog-query";
import { matchScore, tokenize } from "@/lib/fuzzy";
import type { Paise } from "@/lib/money";
import { groupInfo, sizeGuides } from "@/config/catalog-static";
import { db } from "@/server/db";

/**
 * Catalogue reads. Listing data is loaded from PostgreSQL once and cached
 * (tag "catalog"); call `revalidateTag("catalog", ...)` after admin edits or
 * stock changes. Anything that decides money or stock (cart pricing,
 * checkout) reads live rows instead; see `priceLines` and services/checkout.ts.
 */

export const CATALOG_TAG = "catalog";
const NEW_ARRIVAL_COUNT = 8;
export const MAX_QTY_PER_LINE = 10;

interface CatalogData {
  categories: Category[];
  collections: Collection[];
  products: Product[];
}

async function loadCatalogData(): Promise<CatalogData> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const [cats, cols, prods] = await Promise.all([
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
    db.collection.findMany({ orderBy: { sortOrder: "asc" } }),
    db.product.findMany({
      where: { status: "ACTIVE" },
      include: {
        category: { select: { slug: true } },
        collections: { include: { collection: { select: { slug: true } } }, orderBy: { sortOrder: "asc" } },
        variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      },
    }),
  ]);

  return {
    categories: cats.map((c) => ({ slug: c.slug, group: c.group, name: c.name, description: c.description, image: c.image as unknown as CatalogImage })),
    collections: cols.map((c) => ({ slug: c.slug, name: c.name, tagline: c.tagline, image: c.image as unknown as CatalogImage })),
    products: prods
      .filter((p) => p.variants.length > 0)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        categorySlug: p.category.slug,
        description: p.description,
        highlights: p.highlights,
        material: p.material,
        care: p.care,
        countryOfOrigin: p.countryOfOrigin,
        images: p.images as unknown as CatalogImage[],
        variants: p.variants.map((v) => ({
          sku: v.sku,
          size: v.size,
          colour: { name: v.colourName, hex: v.colourHex },
          pricePaise: v.pricePaise,
          mrpPaise: v.mrpPaise,
          stock: Math.max(0, v.stockOnHand - v.stockReserved),
        })),
        sizeGuide: (p.sizeGuide as SizeGuideKey | null) ?? null,
        returnEligible: p.returnEligible,
        collections: p.collections.map((c) => c.collection.slug),
        bestsellerPinned: p.bestsellerPinned,
        popularity: p.popularity,
        publishedAt: p.publishedAt.toISOString(),
        isDemo: p.isDemo,
      })),
  };
}

class CatalogIndex {
  readonly categoryBySlug: Map<string, Category>;
  readonly productBySlug: Map<string, Product>;
  readonly newestIds: Set<string>;
  readonly searchTokens: Map<string, string[]>;

  constructor(readonly data: CatalogData) {
    this.categoryBySlug = new Map(data.categories.map((c) => [c.slug, c]));
    this.productBySlug = new Map(data.products.map((p) => [p.slug, p]));
    this.newestIds = new Set(
      [...data.products]
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
        .slice(0, NEW_ARRIVAL_COUNT)
        .map((p) => p.id),
    );
    this.searchTokens = new Map(
      data.products.map((p) => {
        const category = this.categoryBySlug.get(p.categorySlug);
        const text = [
          p.name,
          category?.name,
          category ? groupInfo[category.group].name : "",
          ...p.variants.map((v) => v.colour.name),
          ...p.collections.map((c) => data.collections.find((x) => x.slug === c)?.name ?? ""),
        ].join(" ");
        return [p.id, tokenize(text)];
      }),
    );
  }

  summary(product: Product): ProductSummary {
    const inStockVariants = product.variants.filter(buyable);
    const pool = inStockVariants.length ? inStockVariants : product.variants;
    const cheapest = pool.reduce((min, v) => (v.pricePaise < min.pricePaise ? v : min), pool[0]);
    const badges: Badge[] = [];
    if (!inStockVariants.length) badges.push("sold-out");
    if (product.bestsellerPinned) badges.push("bestseller");
    if (this.newestIds.has(product.id)) badges.push("new");
    if (cheapest.mrpPaise > cheapest.pricePaise) badges.push("sale");
    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      categoryName: this.categoryBySlug.get(product.categorySlug)?.name ?? "",
      images: product.images.slice(0, 2),
      pricePaise: cheapest.pricePaise,
      mrpPaise: cheapest.mrpPaise,
      priceVaries: new Set(product.variants.map((v) => v.pricePaise)).size > 1,
      inStock: inStockVariants.length > 0,
      badges,
      quickAddSku: product.variants.length === 1 && inStockVariants.length === 1 ? inStockVariants[0].sku : null,
      isDemo: product.isDemo,
    };
  }
}

/** One index per request (React cache), built from the cross-request data cache. */
const getCatalog = cache(async () => new CatalogIndex(await loadCatalogData()));

function buyable(variant: Variant): boolean {
  return variant.stock > 0;
}

/** Categories that have at least one product. Empty ones stay out of menus, filters and the sitemap. */
export async function listCategories(): Promise<Category[]> {
  const { data } = await getCatalog();
  const used = new Set(data.products.map((p) => p.categorySlug));
  return data.categories.filter((c) => used.has(c.slug));
}

export async function getCategory(slug: string): Promise<Category | undefined> {
  return (await getCatalog()).categoryBySlug.get(slug);
}

export interface GroupView {
  slug: CategoryGroup;
  name: string;
  description: string;
  image: CatalogImage;
  categories: Category[];
}

export async function getGroup(group: string): Promise<GroupView | undefined> {
  if (!(group in groupInfo)) return undefined;
  const key = group as CategoryGroup;
  const cats = (await listCategories()).filter((c) => c.group === key);
  return { ...groupInfo[key], slug: key, categories: cats };
}

export async function listGroups(): Promise<GroupView[]> {
  return Promise.all((Object.keys(groupInfo) as CategoryGroup[]).map(async (g) => (await getGroup(g))!));
}

export function categoryHref(category: Pick<Category, "group" | "slug">): string {
  return `/shop/${category.group}/${category.slug}`;
}

export async function listCollections(): Promise<Collection[]> {
  return (await getCatalog()).data.collections;
}

export async function getCollection(slug: string): Promise<Collection | undefined> {
  return (await listCollections()).find((c) => c.slug === slug);
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  return (await getCatalog()).productBySlug.get(slug);
}

export async function getSummariesBySlugs(slugs: string[]): Promise<ProductSummary[]> {
  const c = await getCatalog();
  return slugs.flatMap((slug) => {
    const p = c.productBySlug.get(slug);
    return p ? [c.summary(p)] : [];
  });
}

export async function listProducts(): Promise<Product[]> {
  return (await getCatalog()).data.products;
}

export function getSizeGuide(key: Product["sizeGuide"]) {
  return key ? sizeGuides[key] : null;
}

export async function getBestsellers(limit = 8): Promise<ProductSummary[]> {
  const c = await getCatalog();
  return c.data.products
    .filter((p) => p.bestsellerPinned)
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, limit)
    .map((p) => c.summary(p));
}

export async function getNewArrivals(limit = NEW_ARRIVAL_COUNT): Promise<ProductSummary[]> {
  const c = await getCatalog();
  return [...c.data.products]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, limit)
    .map((p) => c.summary(p));
}

export async function getCollectionProducts(slug: string, limit = 4): Promise<ProductSummary[]> {
  const c = await getCatalog();
  return c.data.products
    .filter((p) => p.collections.includes(slug))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, limit)
    .map((p) => c.summary(p));
}

export async function getRelatedProducts(product: Product, limit = 4): Promise<ProductSummary[]> {
  const c = await getCatalog();
  return c.data.products
    .filter((p) => p.id !== product.id)
    .map((p) => {
      let score = 0;
      if (p.categorySlug === product.categorySlug) score += 3;
      score += p.collections.filter((x) => product.collections.includes(x)).length;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.p.popularity - a.p.popularity)
    .slice(0, limit)
    .map((x) => c.summary(x.p));
}

export interface Scope {
  group?: CategoryGroup;
  category?: string;
  collection?: string;
  newArrivals?: boolean;
}

export interface Facets {
  categories: { slug: string; name: string; count: number }[];
  sizes: string[];
  colours: Colour[];
}

export interface CatalogResult {
  items: ProductSummary[];
  total: number;
  page: number;
  pageCount: number;
  facets: Facets;
}

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "UK 3", "UK 4", "UK 5", "UK 6", "UK 7", "6", "7", "8"];

function variantMatches(v: Variant, q: CatalogQuery): boolean {
  if (q.inStock && !buyable(v)) return false;
  if (q.size.length && (!v.size || !q.size.includes(v.size))) return false;
  if (q.colour.length && !q.colour.includes(v.colour.name)) return false;
  if (q.minPrice != null && v.pricePaise < q.minPrice * 100) return false;
  if (q.maxPrice != null && v.pricePaise > q.maxPrice * 100) return false;
  return true;
}

export async function queryCatalog(query: CatalogQuery, scope: Scope = {}): Promise<CatalogResult> {
  const c = await getCatalog();
  let pool = c.data.products;
  if (scope.group) pool = pool.filter((p) => c.categoryBySlug.get(p.categorySlug)?.group === scope.group);
  if (scope.category) pool = pool.filter((p) => p.categorySlug === scope.category);
  if (scope.collection) pool = pool.filter((p) => p.collections.includes(scope.collection!));
  if (scope.newArrivals) pool = pool.filter((p) => c.newestIds.has(p.id));

  const facetCategories = new Map<string, number>();
  const facetSizes = new Set<string>();
  const facetColours = new Map<string, Colour>();
  for (const p of pool) {
    facetCategories.set(p.categorySlug, (facetCategories.get(p.categorySlug) ?? 0) + 1);
    for (const v of p.variants) {
      if (v.size) facetSizes.add(v.size);
      facetColours.set(v.colour.name, v.colour);
    }
  }

  const scores = new Map<string, number>();
  const matched = pool.filter((p) => {
    if (query.category.length && !query.category.includes(p.categorySlug)) return false;
    if (!p.variants.some((v) => variantMatches(v, query))) return false;
    if (query.q) {
      const s = matchScore(query.q, c.searchTokens.get(p.id) ?? []);
      if (s === 0) return false;
      scores.set(p.id, s);
    }
    return true;
  });

  const minPrice = (p: Product): Paise => Math.min(...p.variants.filter((v) => variantMatches(v, query)).map((v) => v.pricePaise));

  matched.sort((a, b) => {
    const inStockDiff = Number(b.variants.some(buyable)) - Number(a.variants.some(buyable));
    if (inStockDiff !== 0) return inStockDiff;
    switch (query.sort) {
      case "newest":
        return b.publishedAt.localeCompare(a.publishedAt);
      case "price-asc":
        return minPrice(a) - minPrice(b);
      case "price-desc":
        return minPrice(b) - minPrice(a);
      default:
        return (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0) || b.popularity - a.popularity;
    }
  });

  const total = matched.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  return {
    items: matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((p) => c.summary(p)),
    total,
    page,
    pageCount,
    facets: {
      categories: [...facetCategories.entries()].map(([slug, count]) => ({ slug, name: c.categoryBySlug.get(slug)?.name ?? slug, count })),
      sizes: [...facetSizes].sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b)),
      colours: [...facetColours.values()].sort((a, b) => a.name.localeCompare(b.name)),
    },
  };
}

export interface Suggestion {
  type: "product" | "category";
  label: string;
  href: string;
  detail: string;
}

export async function searchSuggestions(rawQuery: string, limit = 6): Promise<Suggestion[]> {
  const q = rawQuery.trim().slice(0, 80);
  if (q.length < 2) return [];
  const c = await getCatalog();
  const cats: Suggestion[] = c.data.categories
    .map((cat) => ({ cat, s: matchScore(q, tokenize(`${cat.name} ${groupInfo[cat.group].name}`)) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 2)
    .map(({ cat }) => ({ type: "category", label: cat.name, href: categoryHref(cat), detail: groupInfo[cat.group].name }));
  const prods: Suggestion[] = c.data.products
    .map((p) => ({ p, s: matchScore(q, c.searchTokens.get(p.id) ?? []) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || b.p.popularity - a.p.popularity)
    .slice(0, limit - cats.length)
    .map(({ p }) => ({ type: "product", label: p.name, href: `/p/${p.slug}`, detail: c.categoryBySlug.get(p.categorySlug)?.name ?? "" }));
  return [...cats, ...prods];
}

// ----------------------------------------------------------- Live pricing

export interface PricedLine {
  sku: string;
  variantId: string;
  quantity: number;
  productSlug: string;
  productName: string;
  variantLabel: string;
  image: CatalogImage;
  unitPricePaise: Paise;
  mrpPaise: Paise;
  lineTotalPaise: Paise;
  available: number;
  issue: "unavailable" | "reduced" | null;
  options: { sku: string; label: string; inStock: boolean }[];
  hsnCode: string | null;
  gstRateBps: number | null;
  isDemo: boolean;
}

const label = (v: { colourName: string; size: string | null }) => [v.colourName, v.size].filter(Boolean).join(" / ");

/**
 * Prices cart lines from live database rows. The browser only ever sends SKUs
 * and quantities; it never decides prices. Unknown or inactive SKUs are dropped.
 */
export async function priceLines(items: { sku: string; quantity: number }[]): Promise<PricedLine[]> {
  if (items.length === 0) return [];
  const variants = await db.variant.findMany({
    where: { sku: { in: items.map((i) => i.sku) }, isActive: true, product: { status: "ACTIVE" } },
    include: { product: { include: { variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } } } },
  });
  const bySku = new Map(variants.map((v) => [v.sku, v]));
  const lines: PricedLine[] = [];
  for (const item of items) {
    const v = bySku.get(item.sku);
    if (!v) continue;
    const requested = Math.min(Math.max(1, Math.floor(item.quantity)), MAX_QTY_PER_LINE);
    const available = Math.max(0, Math.min(v.stockOnHand - v.stockReserved, MAX_QTY_PER_LINE));
    const quantity = available === 0 ? requested : Math.min(requested, available);
    const images = v.product.images as unknown as CatalogImage[];
    lines.push({
      sku: v.sku,
      variantId: v.id,
      quantity,
      productSlug: v.product.slug,
      productName: v.product.name,
      variantLabel: label(v),
      image: images[0],
      unitPricePaise: v.pricePaise,
      mrpPaise: v.mrpPaise,
      lineTotalPaise: available === 0 ? 0 : v.pricePaise * quantity,
      available,
      issue: available === 0 ? "unavailable" : quantity < requested ? "reduced" : null,
      options:
        v.product.variants.length > 1
          ? v.product.variants.map((o) => ({ sku: o.sku, label: label(o), inStock: o.stockOnHand - o.stockReserved > 0 }))
          : [],
      hsnCode: v.product.hsnCode,
      gstRateBps: v.product.gstRateBps,
      isDemo: v.product.isDemo,
    });
  }
  return lines;
}
