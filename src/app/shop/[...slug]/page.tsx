import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { CatalogSkeleton, CatalogView, PageIntro } from "@/components/catalog/catalog-view";
import { categoryHref, getCategory, getGroup, listGroups } from "@/server/services/catalog";

export async function generateStaticParams() {
  return (await listGroups()).flatMap((g) => [{ slug: [g.slug] }, ...g.categories.map((c) => ({ slug: [g.slug, c.slug] }))]);
}

async function resolve(slug: string[]) {
  const [groupSlug, categorySlug, ...extra] = slug;
  if (extra.length) return null;
  const group = await getGroup(groupSlug);
  if (!group) return null;
  if (!categorySlug) return { group, category: null };
  const category = await getCategory(categorySlug);
  if (!category || category.group !== group.slug) return null;
  return { group, category };
}

export async function generateMetadata({ params }: PageProps<"/shop/[...slug]">): Promise<Metadata> {
  const r = await resolve((await params).slug);
  if (!r) return {};
  const name = r.category?.name ?? r.group.name;
  const path = r.category ? categoryHref(r.category) : `/shop/${r.group.slug}`;
  return {
    title: name,
    description: `${r.category?.description ?? r.group.description} Shop ${name.toLowerCase()} at PRETTYWE.`,
    alternates: { canonical: path },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/shop/[...slug]">) {
  const r = await resolve((await params).slug);
  if (!r) notFound();
  const { group, category } = r;
  const basePath = category ? categoryHref(category) : `/shop/${group.slug}`;
  const crumbs = [{ label: group.name, href: `/shop/${group.slug}` }];
  if (category) crumbs.push({ label: category.name, href: basePath });

  return (
    <div className="container-pw pb-10">
      <Breadcrumbs items={crumbs} />
      <PageIntro eyebrow={category ? group.name : "Shop"} title={category?.name ?? group.name} description={category?.description ?? group.description} />
      {!category && group.categories.length > 1 && (
        <ul className="-mt-2 mb-6 flex flex-wrap gap-2" aria-label={`${group.name} categories`}>
          {group.categories.map((c) => (
            <li key={c.slug}>
              <Link href={categoryHref(c)} className="inline-flex min-h-11 items-center rounded-full border border-line bg-pearl px-4 text-sm font-semibold hover:border-berry hover:text-berry">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogView
          searchParams={searchParams}
          basePath={basePath}
          scope={category ? { category: category.slug } : { group: group.slug }}
          showCategoryFilter={!category}
        />
      </Suspense>
    </div>
  );
}
