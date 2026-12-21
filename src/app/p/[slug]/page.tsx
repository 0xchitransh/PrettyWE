import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { business, PENDING_LABEL } from "@/config/business";
import { site } from "@/config/site";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { PincodeCheck } from "@/components/product/pincode-check";
import { ProductCard } from "@/components/product/product-card";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductPurchase } from "@/components/product/product-purchase";
import { JsonLd } from "@/components/seo/json-ld";
import { DemoTag, SectionHeading } from "@/components/ui/primitives";
import {
  categoryHref,
  getCategory,
  getGroup,
  getProductBySlug,
  getRelatedProducts,
  getSizeGuide,
  listProducts,
} from "@/server/services/catalog";
import { listProductReviews } from "@/server/services/reviews";

export async function generateStaticParams() {
  return (await listProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return {};
  const description = product.description.slice(0, 155);
  return {
    title: product.name,
    description,
    alternates: { canonical: `/p/${product.slug}` },
    openGraph: { title: product.name, description, type: "website" },
    robots: product.isDemo ? { index: false, follow: true } : undefined,
  };
}

function Detail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-line py-1" open={title === "Details"}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-bold uppercase tracking-[0.13em] [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-xl leading-none text-berry transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="pb-4 text-[0.95rem] text-espresso/90">{children}</div>
    </details>
  );
}

export default async function ProductPage({ params }: PageProps<"/p/[slug]">) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const category = (await getCategory(product.categorySlug))!;
  const [group, related, reviews] = await Promise.all([getGroup(category.group), getRelatedProducts(product, 4), listProductReviews(product.id)]);
  if (!group) notFound();
  const returnWindow = business.returns.windowDays;
  const anyInStock = product.variants.some((v) => v.stock > 0);
  const prices = product.variants.map((v) => v.pricePaise);

  return (
    <div className="container-pw pb-10">
      <Breadcrumbs
        items={[
          { label: group.name, href: `/shop/${group.slug}` },
          { label: category.name, href: categoryHref(category) },
          { label: product.name, href: `/p/${product.slug}` },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <ProductGallery images={product.images} name={product.name} />

        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow mb-2">{category.name}</p>
          <div className="flex flex-wrap items-start gap-3">
            <h1 className="text-h1">{product.name}</h1>
            {product.isDemo && <DemoTag className="mt-3" />}
          </div>
          <p className="mt-3 text-muted">{product.description}</p>

          <div className="mt-6">
            <ProductPurchase slug={product.slug} name={product.name} variants={product.variants} sizeGuide={getSizeGuide(product.sizeGuide)} />
          </div>

          <div className="mt-6">
            <PincodeCheck />
          </div>

          <div className="mt-6">
            <Detail title="Details">
              <ul className="list-disc space-y-1 pl-5">
                {product.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </Detail>
            <Detail title="Material & care">
              <p>
                <strong>Material:</strong> {product.material}
              </p>
              <p className="mt-1">
                <strong>Care:</strong> {product.care}
              </p>
            </Detail>
            <Detail title="Returns">
              {product.returnEligible ? (
                <p>
                  This item is eligible for return{returnWindow != null ? ` within ${returnWindow} days of delivery` : ""}. Conditions are set out in our{" "}
                  <Link href="/returns" className="underline underline-offset-2">
                    Return &amp; Refund Policy
                  </Link>
                  .
                </p>
              ) : (
                <p>
                  This item is not eligible for return. For damaged or incorrect items, see our{" "}
                  <Link href="/returns" className="underline underline-offset-2">
                    Return &amp; Refund Policy
                  </Link>
                  .
                </p>
              )}
            </Detail>
            <Detail title="Product information">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="font-semibold">Country of origin</dt>
                <dd>{product.countryOfOrigin}</dd>
                <dt className="font-semibold">Sold by</dt>
                <dd>{business.legalEntityName ?? PENDING_LABEL}</dd>
                <dt className="font-semibold">Seller address</dt>
                <dd>{business.registeredAddress ?? PENDING_LABEL}</dd>
                <dt className="font-semibold">Customer care</dt>
                <dd>{business.customerCare.email ?? PENDING_LABEL}</dd>
              </dl>
            </Detail>
          </div>
        </div>
      </div>

      <section aria-labelledby="reviews-title" className="mt-16 border-t border-line pt-10">
        <h2 id="reviews-title" className="text-h2">
          Reviews
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-muted">
            <Star aria-hidden className="h-4 w-4 text-gold" />
            No reviews yet. Reviews from verified buyers will appear here.
          </p>
        ) : null}
      </section>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="mt-16">
          <SectionHeading id="related-title" eyebrow="You may also love" title="Pretty pairings" />
          <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-4">
            {related.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} sizes="(min-width: 768px) 25vw, 50vw" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.description,
          sku: product.variants[0].sku,
          category: category.name,
          brand: { "@type": "Brand", name: site.name },
          countryOfOrigin: product.countryOfOrigin,
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: "INR",
            lowPrice: (Math.min(...prices) / 100).toFixed(2),
            highPrice: (Math.max(...prices) / 100).toFixed(2),
            offerCount: product.variants.length,
            availability: anyInStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            url: new URL(`/p/${product.slug}`, site.url).toString(),
          },
        }}
      />
    </div>
  );
}
