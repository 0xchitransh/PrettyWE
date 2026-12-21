import type { Metadata } from "next";
import Form from "next/form";
import { Search } from "lucide-react";
import { Suspense } from "react";
import { CatalogSkeleton, CatalogView } from "@/components/catalog/catalog-view";
import { parseCatalogQuery, type RawSearchParams } from "@/lib/catalog-query";

export const metadata: Metadata = {
  title: "Search",
  description: "Search PRETTYWE for dresses, bags, jewellery, hair accessories and more.",
  robots: { index: false, follow: true },
};

async function SearchHeading({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const { q } = parseCatalogQuery(await searchParams);
  return (
    <header className="py-8">
      <p className="eyebrow mb-3">Search</p>
      <h1 className="text-h1">{q ? <>Results for “{q}”</> : "What are you looking for?"}</h1>
      <Form action="/search" role="search" className="relative mt-6 max-w-xl">
        <label htmlFor="search-page-input" className="sr-only">
          Search products
        </label>
        <Search aria-hidden className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input
          id="search-page-input"
          name="q"
          type="search"
          defaultValue={q}
          maxLength={80}
          placeholder="Search bows, earrings, dresses…"
          className="min-h-14 w-full rounded-full border border-line bg-pearl pl-13 pr-5 text-base outline-none focus:border-berry"
        />
      </Form>
    </header>
  );
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="container-pw pb-10">
      <Suspense fallback={<div className="h-48" />}>
        <SearchHeading searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogView searchParams={searchParams} basePath="/search" />
      </Suspense>
    </div>
  );
}
