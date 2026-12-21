import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { CatalogSkeleton, CatalogView, PageIntro } from "@/components/catalog/catalog-view";

export const metadata: Metadata = {
  title: "New Arrivals",
  description: "The latest dresses, bags, jewellery and accessories at PRETTYWE.",
  alternates: { canonical: "/new-arrivals" },
};

export default function NewArrivalsPage({ searchParams }: PageProps<"/new-arrivals">) {
  return (
    <div className="container-pw pb-10">
      <Breadcrumbs items={[{ label: "New arrivals", href: "/new-arrivals" }]} />
      <PageIntro eyebrow="Just in" title="New arrivals" description="Our newest pieces, freshly added to the boutique." />
      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogView searchParams={searchParams} basePath="/new-arrivals" scope={{ newArrivals: true }} />
      </Suspense>
    </div>
  );
}
