import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { CatalogSkeleton, CatalogView, PageIntro } from "@/components/catalog/catalog-view";
import { getCollection, listCollections } from "@/server/services/catalog";

export async function generateStaticParams() {
  return (await listCollections()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/edit/[slug]">): Promise<Metadata> {
  const c = await getCollection((await params).slug);
  if (!c) return {};
  return { title: c.name, description: `${c.tagline} Shop the ${c.name} edit at PRETTYWE.`, alternates: { canonical: `/edit/${c.slug}` } };
}

export default async function EditPage({ params, searchParams }: PageProps<"/edit/[slug]">) {
  const c = await getCollection((await params).slug);
  if (!c) notFound();
  return (
    <div className="container-pw pb-10">
      <Breadcrumbs items={[{ label: "The Pretty Edit", href: "/#edit-title" }, { label: c.name, href: `/edit/${c.slug}` }]} />
      <PageIntro eyebrow="The Pretty Edit" title={c.name} description={c.tagline} />
      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogView searchParams={searchParams} basePath={`/edit/${c.slug}`} scope={{ collection: c.slug }} />
      </Suspense>
    </div>
  );
}
