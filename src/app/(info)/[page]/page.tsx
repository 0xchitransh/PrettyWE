import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileWarning } from "lucide-react";
import { getInfoPage, getInfoPages } from "@/config/info-pages";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";

export function generateStaticParams() {
  return getInfoPages().map((p) => ({ page: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const page = getInfoPage((await params).page);
  if (!page) return {};
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: `/${page.slug}` },
    // Draft legal pages stay out of search results until they are final.
    robots: page.legalReview ? { index: false, follow: true } : undefined,
  };
}

export default async function InfoPageRoute({ params }: PageProps<"/[page]">) {
  const page = getInfoPage((await params).page);
  if (!page) notFound();
  return (
    <div className="container-pw max-w-3xl pb-16">
      <Breadcrumbs items={[{ label: page.title, href: `/${page.slug}` }]} />
      <h1 className="text-h1">{page.title}</h1>
      {page.legalReview && (
        <p role="note" className="mt-6 flex gap-3 rounded-card border border-gold/60 bg-gold-soft/40 p-4 text-sm">
          <FileWarning aria-hidden className="h-5 w-5 shrink-0 text-berry" />
          <span>
            <strong>Draft, pending legal review.</strong> This page is a placeholder structure, not our final policy. Bracketed items are still to be
            confirmed.
          </span>
        </p>
      )}
      <div className="mt-8 space-y-8">
        {page.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-h3">{s.heading}</h2>
            <div className="mt-2 space-y-2 text-espresso/90">
              {s.body.map((b) => (
                <p key={b}>{b}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
