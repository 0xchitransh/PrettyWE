import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import { parseCatalogQuery, serializeCatalogQuery, type CatalogQuery, type RawSearchParams } from "@/lib/catalog-query";
import { ProductCard } from "@/components/product/product-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { listCategories, queryCatalog, type Scope } from "@/server/services/catalog";
import { ActiveFilters, CatalogToolbar, FilterSidebar } from "./filter-controls";

function Pagination({ basePath, query, page, pageCount }: { basePath: string; query: CatalogQuery; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  const href = (p: number) => `${basePath}${serializeCatalogQuery({ ...query, page: p })}`;
  const linkCls = "inline-flex h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm font-semibold";
  return (
    <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} className={clsx(linkCls, "border-line hover:border-berry")} aria-label="Previous page">
          <ChevronLeft aria-hidden className="h-4 w-4" />
        </Link>
      ) : null}
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
        <Link
          key={p}
          href={href(p)}
          aria-current={p === page ? "page" : undefined}
          className={clsx(linkCls, p === page ? "border-berry bg-berry text-white" : "border-line hover:border-berry")}
        >
          {p}
        </Link>
      ))}
      {page < pageCount ? (
        <Link href={href(page + 1)} className={clsx(linkCls, "border-line hover:border-berry")} aria-label="Next page">
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Link>
      ) : null}
    </nav>
  );
}

/** Product listing with URL-driven filters, sorting and pagination. */
export async function CatalogView({
  searchParams,
  scope = {},
  basePath,
  showCategoryFilter = true,
}: {
  searchParams: Promise<RawSearchParams>;
  scope?: Scope;
  basePath: string;
  showCategoryFilter?: boolean;
}) {
  const query = parseCatalogQuery(await searchParams);
  const [result, categories] = await Promise.all([queryCatalog(query, scope), listCategories()]);
  const categoryNames = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  const hasFilters =
    query.category.length > 0 || query.size.length > 0 || query.colour.length > 0 || query.minPrice != null || query.maxPrice != null || query.inStock;

  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-12">
      <FilterSidebar query={query} facets={result.facets} showCategories={showCategoryFilter} />
      <div>
        <CatalogToolbar query={query} facets={result.facets} total={result.total} showCategories={showCategoryFilter} />
        <ActiveFilters query={query} categoryNames={categoryNames} />
        {result.items.length === 0 ? (
          <EmptyState
            title={query.q ? `Nothing found for “${query.q}”` : "No pieces match these filters"}
            icon={<SearchX aria-hidden className="h-8 w-8" />}
            action={
              hasFilters ? (
                <ButtonLink href={`${basePath}${serializeCatalogQuery({ q: query.q, sort: query.sort })}`}>Clear filters</ButtonLink>
              ) : (
                <ButtonLink href="/new-arrivals">Browse new arrivals</ButtonLink>
              )
            }
          >
            {query.q
              ? "Check the spelling, try a more general word like “bag” or “earrings”, or browse a category."
              : "Try removing a filter or widening the price range."}
          </EmptyState>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3">
            {result.items.map((p, i) => (
              <li key={p.id}>
                <ProductCard product={p} eager={i < 2} sizes="(min-width: 1024px) 24vw, (min-width: 768px) 31vw, 50vw" />
              </li>
            ))}
          </ul>
        )}
        <Pagination basePath={basePath} query={query} page={result.page} pageCount={result.pageCount} />
      </div>
    </div>
  );
}

export function CatalogSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-12" aria-busy="true" aria-label="Loading products">
      <div className="hidden space-y-4 lg:block">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div>
        <Skeleton className="h-14" />
        <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i}>
              <Skeleton className="aspect-[4/5] rounded-card" />
              <Skeleton className="mt-3 h-4 w-3/4" />
              <Skeleton className="mt-2 h-4 w-1/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PageIntro({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <header className="pb-6 pt-2 md:pb-8">
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <h1 className="text-h1">{title}</h1>
      {description && <p className="mt-3 max-w-2xl text-muted">{description}</p>}
    </header>
  );
}
