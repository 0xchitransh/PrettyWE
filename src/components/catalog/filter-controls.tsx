"use client";

import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { SlidersHorizontal, X } from "lucide-react";
import { useId, useState, useTransition, type ReactNode } from "react";
import type { Colour } from "@/lib/catalog-types";
import { SORT_OPTIONS, serializeCatalogQuery, type CatalogQuery, type SortValue } from "@/lib/catalog-query";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

export interface FacetData {
  categories: { slug: string; name: string; count: number }[];
  sizes: string[];
  colours: Colour[];
}

const PRICE_PRESETS = [
  { label: "Under ₹499", min: null, max: 499 },
  { label: "₹500 – ₹999", min: 500, max: 999 },
  { label: "₹1,000 – ₹1,499", min: 1000, max: 1499 },
  { label: "₹1,500 and above", min: 1500, max: null },
] as const;

function useQueryNavigation(query: CatalogQuery) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const navigate = (patch: Partial<CatalogQuery>) => {
    // Any filter change returns to page 1.
    const next = { ...query, page: 1, ...patch };
    startTransition(() => router.push(`${pathname}${serializeCatalogQuery(next)}`, { scroll: false }));
  };
  return { navigate, pending };
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-b border-line py-5 first:pt-0">
      <legend className="eyebrow mb-3 float-left w-full">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

function FilterFields({
  query,
  facets,
  showCategories,
  navigate,
}: {
  query: CatalogQuery;
  facets: FacetData;
  showCategories: boolean;
  navigate: (patch: Partial<CatalogQuery>) => void;
}) {
  const id = useId();
  const [min, setMin] = useState(query.minPrice?.toString() ?? "");
  const [max, setMax] = useState(query.maxPrice?.toString() ?? "");

  return (
    <div>
      {showCategories && facets.categories.length > 1 && (
        <Group title="Category">
          <ul className="space-y-1">
            {facets.categories.map((c) => (
              <li key={c.slug}>
                <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-berry"
                    checked={query.category.includes(c.slug)}
                    onChange={() => navigate({ category: toggle(query.category, c.slug) })}
                  />
                  <span className="flex-1">{c.name}</span>
                  <span className="text-xs text-muted">{c.count}</span>
                </label>
              </li>
            ))}
          </ul>
        </Group>
      )}

      <Group title="Price">
        <ul className="space-y-1">
          {PRICE_PRESETS.map((p) => {
            const checked = query.minPrice === p.min && query.maxPrice === p.max;
            return (
              <li key={p.label}>
                <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="radio"
                    name={`${id}-price`}
                    className="h-5 w-5 accent-berry"
                    checked={checked}
                    onChange={() => {
                      setMin(p.min?.toString() ?? "");
                      setMax(p.max?.toString() ?? "");
                      navigate({ minPrice: p.min, maxPrice: p.max });
                    }}
                  />
                  {p.label}
                </label>
              </li>
            );
          })}
        </ul>
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const lo = min === "" ? null : Math.max(0, Math.floor(Number(min)));
            const hi = max === "" ? null : Math.max(0, Math.floor(Number(max)));
            navigate({
              minPrice: Number.isFinite(lo) ? lo : null,
              maxPrice: Number.isFinite(hi) ? hi : null,
            });
          }}
        >
          <label className="flex-1 text-xs font-semibold text-muted">
            Min ₹
            <input
              inputMode="numeric"
              pattern="[0-9]*"
              value={min}
              onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))}
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-pearl px-3 text-base text-espresso"
            />
          </label>
          <label className="flex-1 text-xs font-semibold text-muted">
            Max ₹
            <input
              inputMode="numeric"
              pattern="[0-9]*"
              value={max}
              onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))}
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-pearl px-3 text-base text-espresso"
            />
          </label>
          <Button type="submit" size="sm" variant="secondary">
            Go
          </Button>
        </form>
      </Group>

      {facets.sizes.length > 0 && (
        <Group title="Size">
          <ul className="flex flex-wrap gap-2">
            {facets.sizes.map((s) => {
              const on = query.size.includes(s);
              return (
                <li key={s}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => navigate({ size: toggle(query.size, s) })}
                    className={clsx(
                      "min-h-11 min-w-11 rounded-full border px-3 text-sm font-semibold transition-colors",
                      on ? "border-berry bg-berry text-white" : "border-line bg-pearl hover:border-berry",
                    )}
                  >
                    {s}
                  </button>
                </li>
              );
            })}
          </ul>
        </Group>
      )}

      {facets.colours.length > 0 && (
        <Group title="Colour">
          <ul className="flex flex-wrap gap-2">
            {facets.colours.map((c) => {
              const on = query.colour.includes(c.name);
              return (
                <li key={c.name}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => navigate({ colour: toggle(query.colour, c.name) })}
                    className={clsx(
                      "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm transition-colors",
                      on ? "border-berry bg-blush-soft font-semibold text-berry" : "border-line bg-pearl hover:border-berry",
                    )}
                  >
                    <span aria-hidden className="h-4 w-4 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />
                    {c.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </Group>
      )}

      <Group title="Availability">
        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-berry" checked={query.inStock} onChange={() => navigate({ inStock: !query.inStock })} />
          In stock only
        </label>
      </Group>
    </div>
  );
}

export function CatalogToolbar({
  query,
  facets,
  total,
  showCategories,
}: {
  query: CatalogQuery;
  facets: FacetData;
  total: number;
  showCategories: boolean;
}) {
  const { navigate, pending } = useQueryNavigation(query);
  const [open, setOpen] = useState(false);
  const sortId = useId();
  const activeCount =
    query.category.length + query.size.length + query.colour.length + (query.minPrice != null || query.maxPrice != null ? 1 : 0) + (query.inStock ? 1 : 0);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-3" aria-busy={pending || undefined}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-pearl px-4 text-sm font-semibold hover:border-berry lg:hidden"
      >
        <SlidersHorizontal aria-hidden className="h-4 w-4" />
        Filters{activeCount ? ` (${activeCount})` : ""}
      </button>
      <p className="text-sm text-muted" aria-live="polite">
        {pending ? "Updating…" : `${total} ${total === 1 ? "piece" : "pieces"}`}
      </p>
      <div className="flex items-center gap-2">
        <label htmlFor={sortId} className="text-sm text-muted">
          Sort
        </label>
        <select
          id={sortId}
          value={query.sort}
          onChange={(e) => navigate({ sort: e.target.value as SortValue })}
          className="min-h-11 rounded-full border border-line bg-pearl px-4 text-sm font-semibold"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        side="left"
        title="Filters"
        footer={
          <Button className="w-full" onClick={() => setOpen(false)}>
            Show {total} {total === 1 ? "piece" : "pieces"}
          </Button>
        }
      >
        <div className="px-5 py-4">
          <FilterFields key={`${query.minPrice}-${query.maxPrice}`} query={query} facets={facets} showCategories={showCategories} navigate={navigate} />
        </div>
      </Sheet>
    </div>
  );
}

export function FilterSidebar({ query, facets, showCategories }: { query: CatalogQuery; facets: FacetData; showCategories: boolean }) {
  const { navigate } = useQueryNavigation(query);
  return (
    <aside aria-label="Filters" className="hidden lg:block">
      <FilterFields key={`${query.minPrice}-${query.maxPrice}`} query={query} facets={facets} showCategories={showCategories} navigate={navigate} />
    </aside>
  );
}

export function ActiveFilters({ query, categoryNames }: { query: CatalogQuery; categoryNames: Record<string, string> }) {
  const { navigate } = useQueryNavigation(query);
  const chips: { label: string; clear: Partial<CatalogQuery> }[] = [
    ...query.category.map((c) => ({ label: categoryNames[c] ?? c, clear: { category: query.category.filter((x) => x !== c) } })),
    ...query.size.map((s) => ({ label: `Size ${s}`, clear: { size: query.size.filter((x) => x !== s) } })),
    ...query.colour.map((c) => ({ label: c, clear: { colour: query.colour.filter((x) => x !== c) } })),
  ];
  if (query.minPrice != null || query.maxPrice != null) {
    const label =
      query.minPrice != null && query.maxPrice != null
        ? `₹${query.minPrice} – ₹${query.maxPrice}`
        : query.minPrice != null
          ? `₹${query.minPrice} and above`
          : `Under ₹${query.maxPrice}`;
    chips.push({ label, clear: { minPrice: null, maxPrice: null } });
  }
  if (query.inStock) chips.push({ label: "In stock", clear: { inStock: false } });
  if (query.q) chips.push({ label: `“${query.q}”`, clear: { q: "" } });
  if (chips.length === 0) return null;

  return (
    <ul className="flex flex-wrap items-center gap-2 py-3" aria-label="Active filters">
      {chips.map((c) => (
        <li key={c.label}>
          <button
            type="button"
            onClick={() => navigate(c.clear)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-blush-soft px-3 text-sm font-semibold text-berry hover:bg-blush"
            aria-label={`Remove filter ${c.label}`}
          >
            {c.label}
            <X aria-hidden className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={() => navigate({ category: [], size: [], colour: [], minPrice: null, maxPrice: null, inStock: false, q: "" })}
          className="min-h-10 px-2 text-sm font-semibold text-muted underline underline-offset-2 hover:text-berry"
        >
          Clear all
        </button>
      </li>
    </ul>
  );
}
