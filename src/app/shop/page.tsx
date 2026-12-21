import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { CatalogSkeleton, CatalogView, PageIntro } from "@/components/catalog/catalog-view";

export const metadata: Metadata = {
  title: "Shop All",
  description: "Shop dresses, tops, bags, jewellery, hair accessories, footwear, watches, sunglasses, beauty and gift sets at PRETTYWE.",
  alternates: { canonical: "/shop" },
};

export default function ShopAllPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="container-pw pb-10">
      <Breadcrumbs items={[{ label: "Shop all", href: "/shop" }]} />
      <PageIntro eyebrow="The boutique" title="Shop all" description="Every pretty piece in one place. Filter by category, price, size or colour." />
      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogView searchParams={searchParams} basePath="/shop" />
      </Suspense>
    </div>
  );
}
