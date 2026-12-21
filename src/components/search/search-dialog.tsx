"use client";

import Link from "next/link";
import Form from "next/form";
import { ArrowRight, Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { Suggestion } from "@/server/services/catalog";
import { useShopUI } from "@/components/providers/shop-ui";
import { Sheet } from "@/components/ui/sheet";

const POPULAR = ["Hair bows", "Pearl earrings", "Mini bag", "Midi dress", "Gift sets"];

export function SearchDialog() {
  const { searchOpen, closeSearch } = useShopUI();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ q: string; items: Suggestion[] }>({ q: "", items: [] });
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const trimmed = query.trim();

  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/search/suggest?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : { suggestions: [] }))
        .then((d: { suggestions: Suggestion[] }) => {
          setResults({ q: trimmed, items: d.suggestions });
        })
        .catch(() => {});
    }, 140);
    return () => {
      window.clearTimeout(t);
      controller.abort();
    };
  }, [trimmed]);

  const suggestions = trimmed.length >= 2 && results.q === trimmed ? results.items : [];
  const showEmpty = trimmed.length >= 2 && results.q === trimmed && suggestions.length === 0;

  return (
    <Sheet open={searchOpen} onClose={closeSearch} side="top" title="Search">
      <div className="container-pw max-w-3xl py-5">
        <Form
          action="/search"
          onSubmit={(e) => {
            if (!trimmed) {
              e.preventDefault();
              return;
            }
            closeSearch();
          }}
          role="search"
          className="relative"
        >
          <label htmlFor="site-search" className="sr-only">
            Search products and categories
          </label>
          <Search aria-hidden className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
          <input
            ref={inputRef}
            id="site-search"
            name="q"
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={80}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Arrow down moves into the suggestion links; Tab works too.
              if (e.key === "ArrowDown" && suggestions.length) {
                e.preventDefault();
                document.querySelector<HTMLAnchorElement>(`#${CSS.escape(listId)} a`)?.focus();
              }
            }}
            aria-describedby={suggestions.length ? `${listId}-hint` : undefined}
            placeholder="Search bows, earrings, dresses…"
            className="min-h-14 w-full rounded-full border border-line bg-pearl pl-13 pr-28 text-base outline-none transition-colors placeholder:text-muted focus:border-berry"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 inline-flex min-h-11 -translate-y-1/2 items-center gap-1 rounded-full bg-berry px-4 text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-berry-deep"
          >
            Search
          </button>
        </Form>

        <div className="mt-4 min-h-24" aria-live="polite">
          {suggestions.length > 0 && (
            <>
            <p id={`${listId}-hint`} className="sr-only">
              {suggestions.length} suggestions. Press the down arrow or Tab to browse them.
            </p>
            <ul
              id={listId}
              aria-label="Suggestions"
              className="divide-y divide-line overflow-hidden rounded-card border border-line bg-pearl"
              onKeyDown={(e) => {
                const links = Array.from(e.currentTarget.querySelectorAll("a"));
                const i = links.indexOf(document.activeElement as HTMLAnchorElement);
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  links[Math.min(i + 1, links.length - 1)]?.focus();
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  if (i <= 0) inputRef.current?.focus();
                  else links[i - 1]?.focus();
                }
              }}
            >
              {suggestions.map((s) => (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    onNavigate={closeSearch}
                    className="flex min-h-12 items-center justify-between gap-3 px-5 py-2 hover:bg-blush-soft focus-visible:bg-blush-soft"
                  >
                    <span>
                      <span className="block font-semibold">{s.label}</span>
                      <span className="block text-xs uppercase tracking-[0.12em] text-muted">
                        {s.type === "category" ? `Category · ${s.detail}` : s.detail}
                      </span>
                    </span>
                    <ArrowRight aria-hidden className="h-4 w-4 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
            </>
          )}
          {showEmpty && (
            <p className="text-sm text-muted">
              No matches for “{trimmed}”. Try a simpler word like “bag” or “earrings”.
            </p>
          )}
          {trimmed.length < 2 && (
            <div>
              <p className="eyebrow mb-3">Popular searches</p>
              <ul className="flex flex-wrap gap-2">
                {POPULAR.map((p) => (
                  <li key={p}>
                    <Link
                      href={`/search?q=${encodeURIComponent(p)}`}
                      onNavigate={closeSearch}
                      className="inline-flex min-h-11 items-center rounded-full border border-line bg-pearl px-4 text-sm hover:border-berry hover:text-berry"
                    >
                      {p}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
