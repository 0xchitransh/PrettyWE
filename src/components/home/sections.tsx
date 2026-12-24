import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Gem, HeartHandshake, MessageCircleHeart, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { business } from "@/config/business";
import { budgetEdits } from "@/config/site";
import type { CatalogImage as CatalogImageData, ProductSummary, Review } from "@/lib/catalog-types";
import { Butterflies } from "@/components/motion/butterflies";
import { CatalogImage } from "@/components/product/catalog-image";
import { ProductCard } from "@/components/product/product-card";
import { NewsletterForm } from "@/components/newsletter/newsletter-form";
import { ButtonLink } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/primitives";
import { ProductRail, RailItem } from "./product-rail";

const section = "container-pw py-14 md:py-20";

/* ----------------------------------------------------------- Category grid */

export interface CategoryTile {
  title: string;
  description: string;
  href: string;
  image: CatalogImageData;
}

export function ShopByCategory({ tiles }: { tiles: CategoryTile[] }) {
  return (
    <section aria-labelledby="cat-title" className={clsx(section, "reveal")}>
      <SectionHeading id="cat-title" eyebrow="Shop by category" title="Everything you love, beautifully sorted" />
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        {tiles.map((t, i) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-card bg-ivory-deep shadow-soft transition-shadow duration-500 hover:shadow-lift sm:aspect-[5/6]"
            >
              <div className="absolute inset-0 transition-transform duration-700 ease-soft group-hover:scale-[1.05]">
                <CatalogImage image={t.image} sizes="(min-width: 1024px) 33vw, 50vw" eager={i < 2} />
              </div>
              <div className="relative m-2.5 rounded-2xl bg-pearl/92 p-3 backdrop-blur-sm transition-transform duration-500 ease-soft group-hover:-translate-y-1 sm:m-4 sm:p-5">
                <h3 className="text-xl sm:text-h3">{t.title}</h3>
                <p className="mt-1 hidden text-sm text-muted sm:block">{t.description}</p>
                <span className="mt-2 inline-flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-berry">
                  Explore
                  <ArrowRight aria-hidden className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------- Pretty Edit */

export interface EditTile {
  slug: string;
  name: string;
  tagline: string;
  image: CatalogImageData;
  products: ProductSummary[];
}

export function PrettyEdit({ edits }: { edits: EditTile[] }) {
  return (
    <section aria-labelledby="edit-title" className="bg-blush-soft/60">
      <div className={clsx(section, "reveal")}>
        <SectionHeading
          id="edit-title"
          eyebrow="The Pretty Edit"
          title="Curated for every kind of day"
          description="Little collections we put together so you can shop a mood, not just a category."
        />
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {edits.map((e) => (
            <li key={e.slug} className="group overflow-hidden rounded-card bg-pearl shadow-soft">
              <Link href={`/edit/${e.slug}`} className="relative block aspect-[16/10] overflow-hidden">
                <div className="absolute inset-0 transition-transform duration-700 ease-soft group-hover:scale-[1.04]">
                  <CatalogImage image={e.image} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
                </div>
                <span className="sr-only">Shop {e.name}</span>
              </Link>
              <div className="p-5">
                <h3 className="text-h3">
                  <Link href={`/edit/${e.slug}`} className="hover:underline hover:decoration-gold hover:underline-offset-4">
                    {e.name}
                  </Link>
                </h3>
                <p className="mt-1 text-sm text-muted">{e.tagline}</p>
                {e.products.length > 0 && (
                  <ul className="mt-4 flex gap-2" aria-label={`Pieces from ${e.name}`}>
                    {e.products.slice(0, 4).map((p) => (
                      <li key={p.id}>
                        <Link
                          href={`/p/${p.slug}`}
                          className="relative block aspect-square w-14 overflow-hidden rounded-xl ring-1 ring-line transition-transform hover:-translate-y-0.5 sm:w-16"
                          aria-label={p.name}
                        >
                          <CatalogImage image={p.images[0]} sizes="64px" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- Bestsellers */

export function Bestsellers({ products }: { products: ProductSummary[] }) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby="best-title" className={clsx(section, "reveal")}>
      <SectionHeading
        id="best-title"
        eyebrow="Bestsellers"
        title="The pieces everyone's adding"
        description="Hand-picked favourites for now. Once orders come in, this list will follow real sales."
        action={
          <ButtonLink href="/shop?sort=popular" variant="link">
            Shop all bestsellers
          </ButtonLink>
        }
      />
      <ProductRail label="Bestsellers">
        {products.map((p) => (
          <RailItem key={p.id}>
            <ProductCard product={p} sizes="(min-width: 1024px) 24vw, (min-width: 768px) 31vw, 68vw" />
          </RailItem>
        ))}
      </ProductRail>
    </section>
  );
}

/* ------------------------------------------------------------ New arrivals */

export function NewArrivals({ products }: { products: ProductSummary[] }) {
  if (products.length === 0) return null;
  const [lead, ...rest] = products;
  return (
    <section aria-labelledby="new-title" className={clsx(section, "reveal")}>
      <SectionHeading
        id="new-title"
        eyebrow="Just in"
        title="New arrivals"
        action={
          <ButtonLink href="/new-arrivals" variant="link">
            See everything new
          </ButtonLink>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1.1fr_2fr] lg:gap-8">
        <Link href={`/p/${lead.slug}`} className="group relative hidden overflow-hidden rounded-card bg-ivory-deep shadow-soft lg:block">
          <div className="absolute inset-0 transition-transform duration-700 ease-soft group-hover:scale-[1.03]">
            <CatalogImage image={lead.images[0]} sizes="36vw" />
          </div>
          <div className="absolute inset-x-5 bottom-5 rounded-2xl bg-pearl/92 p-5 backdrop-blur-sm">
            <p className="eyebrow mb-2">Newest drop</p>
            <p className="font-serif text-h3 text-berry">{lead.name}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-berry">
              Discover <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3">
          {/* The lead item is the large tile on desktop, so the grid shows the next six there. */}
          {[lead, ...rest].slice(0, 7).map((p, i) => (
            <li key={p.id} className={i === 0 ? "lg:hidden" : i === 6 ? "hidden lg:block" : undefined}>
              <ProductCard product={p} sizes="(min-width: 1024px) 20vw, (min-width: 768px) 31vw, 50vw" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Shop by budget */

const budgetTone: Record<(typeof budgetEdits)[number]["tone"], string> = {
  blush: "bg-blush-soft text-berry",
  ivory: "bg-pearl text-berry ring-1 ring-line",
  champagne: "bg-gold-soft/70 text-berry-deep",
  berry: "bg-berry text-white",
};

export function ShopByBudget() {
  return (
    <section aria-labelledby="budget-title" className={clsx(section, "reveal")}>
      <SectionHeading id="budget-title" eyebrow="Shop by budget" title="Pretty, at every price" align="center" />
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {budgetEdits.map((b) => (
          <li key={b.label}>
            <Link
              href={b.href}
              className={clsx(
                "group relative flex min-h-36 flex-col justify-between overflow-hidden rounded-card p-5 shadow-soft transition-[transform,box-shadow] duration-300 ease-soft hover:-translate-y-1 hover:shadow-lift sm:min-h-44 sm:p-7",
                budgetTone[b.tone],
              )}
            >
              <span className="text-[0.7rem] font-bold uppercase tracking-[0.16em] opacity-90">{b.note}</span>
              <span className="pr-6 font-serif text-[1.4rem] font-semibold leading-tight whitespace-nowrap sm:text-h3">{b.label}</span>
              <ArrowRight aria-hidden className="absolute bottom-5 right-5 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1 sm:bottom-7 sm:right-7" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* --------------------------------------------------------- Campaign banner */

export function CampaignBanner() {
  return (
    <section aria-labelledby="campaign-title" className="container-pw py-6 md:py-10">
      <div className="reveal relative overflow-hidden rounded-[2rem] bg-berry text-white shadow-lift">
        <div className="grid items-center md:grid-cols-[1.1fr_1fr]">
          <div className="relative z-10 p-8 sm:p-12 lg:p-16">
            <p className="mb-4 text-[0.75rem] font-bold uppercase tracking-[0.18em] text-gold-soft">The party edit</p>
            <h2 id="campaign-title" className="text-h1 text-white">
              Pretty Things.
              <br />
              <em className="font-medium italic">Pretty Moments.</em>
            </h2>
            <p className="mt-4 max-w-md text-white/90">Watches, jewellery sets and little luxuries for every celebration on your calendar.</p>
            <ButtonLink href="/edit/party-ready" variant="light" size="lg" className="mt-8">
              Shop Party Ready
            </ButtonLink>
          </div>
          <div className="relative grid h-72 grid-cols-2 gap-3 p-4 sm:h-96 md:h-full md:min-h-[28rem] md:p-6">
            <div className="relative overflow-hidden rounded-[999px_999px_1.25rem_1.25rem]">
              <CatalogImage image={{ kind: "photo", src: "/brand/campaign-1.jpg", width: 800, height: 1100, alt: "A satchel with a satin bow, scrunchies and a watch on plum velvet" }} sizes="(min-width: 768px) 20vw, 40vw" />
            </div>
            <div className="grid gap-3">
              <div className="relative overflow-hidden rounded-card">
                <CatalogImage image={{ kind: "photo", src: "/brand/campaign-2.jpg", width: 800, height: 800, alt: "A jewellery set in a blush gift box with a gold watch" }} sizes="(min-width: 768px) 20vw, 40vw" />
              </div>
              <div className="relative overflow-hidden rounded-card">
                <CatalogImage image={{ kind: "photo", src: "/brand/campaign-3.jpg", width: 800, height: 800, alt: "Flower claw clips in soft colours on a white plate" }} sizes="(min-width: 768px) 20vw, 40vw" />
              </div>
            </div>
          </div>
        </div>
        <Butterflies
          className="inset-0 hidden md:block"
          butterflies={[
            { top: "10%", left: "48%", size: 28, rotate: -10, duration: 16, delay: -4, drift: [14, -16, -10, -28, -18, -8], tone: "gold" },
          ]}
          sparkles={[{ top: "78%", left: "46%", size: 9, duration: 5, delay: -1 }]}
        />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Why PRETTYWE */

export function WhyPrettywe() {
  const returnWindow = business.returns.windowDays;
  const features = [
    { icon: Gem, title: "Carefully selected", body: "Every piece is hand-picked for how it looks and feels." },
    { icon: ShieldCheck, title: "Secure payments", body: "UPI and cards are processed by Razorpay. We never store your card details." },
    { icon: Truck, title: "Reliable delivery", body: "Check delivery to your pincode before you pay, and see every charge upfront." },
    { icon: MessageCircleHeart, title: "Easy support", body: "Questions about sizing or an order? Reach us through the contact page." },
    {
      icon: RotateCcw,
      title: "Easy returns",
      body:
        returnWindow != null
          ? `Eligible items can be returned within ${returnWindow} days, as set out in our returns policy.`
          : "Clear, simple returns on eligible items, as set out in our returns policy.",
    },
  ];
  return (
    <section aria-labelledby="why-title" className="bg-pearl">
      <div className={clsx(section, "reveal")}>
        <SectionHeading id="why-title" eyebrow="Why PRETTYWE" title="A boutique you can trust" align="center" />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {features.map(({ icon: Icon, title, body }) => (
            <li key={title} className="rounded-card border border-line bg-ivory p-6 text-center">
              <span className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-blush-soft text-berry">
                <Icon aria-hidden className="h-5 w-5" />
              </span>
              <h3 className="font-sans text-base font-bold text-espresso">{title}</h3>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-center text-xs text-muted">
          <HeartHandshake aria-hidden className="mr-1 inline h-4 w-4 align-[-3px] text-gold" />
          See our <Link href="/shipping" className="underline underline-offset-2">shipping</Link> and{" "}
          <Link href="/returns" className="underline underline-offset-2">returns</Link> policies for the details.
        </p>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- Customer stories */

/** Renders only genuine reviews. With none, the section is not shown at all. */
export function CustomerStories({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;
  return (
    <section aria-labelledby="stories-title" className={clsx(section, "reveal")}>
      <SectionHeading id="stories-title" eyebrow="Customer stories" title="Loved by our customers" />
      <ProductRail label="Customer reviews">
        {reviews.map((r) => (
          <RailItem key={r.id}>
            <figure className="flex h-full flex-col gap-4 rounded-card border border-line bg-pearl p-6">
              <p className="text-gold" aria-label={`${r.rating} out of 5 stars`}>
                {"★".repeat(r.rating)}
                <span className="text-line">{"★".repeat(5 - r.rating)}</span>
              </p>
              <blockquote className="flex-1 text-espresso">“{r.text}”</blockquote>
              <figcaption className="text-sm">
                <span className="font-bold">{r.author}</span>
                {r.verifiedPurchase && <span className="ml-2 text-xs font-bold uppercase tracking-wider text-berry">Verified purchase</span>}
                {r.product && (
                  <Link href={`/p/${r.product.slug}`} className="mt-1 block text-muted hover:text-berry">
                    {r.product.name}
                  </Link>
                )}
              </figcaption>
            </figure>
          </RailItem>
        ))}
      </ProductRail>
    </section>
  );
}

/* -------------------------------------------------------- Looks gallery */

export function LooksGallery({ products }: { products: ProductSummary[] }) {
  const instagram = business.social.instagram;
  // Uniform 4:5 tiles; alternate columns sit slightly lower for an editorial rhythm.
  const shapes = ["", "md:translate-y-8", "", "md:translate-y-8", "", "md:translate-y-8"];
  return (
    <section aria-labelledby="looks-title" className={clsx(section, "reveal")}>
      <SectionHeading
        id="looks-title"
        eyebrow={instagram ? "@prettywe" : "Style inspiration"}
        title="Pretty Looks Good on You."
        description="Little styling ideas from the boutique. Tap a look to shop it."
        align="center"
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-6 md:pb-8">
        {products.slice(0, 6).map((p, i) => (
          <li key={p.id} className={clsx("relative aspect-[4/5] overflow-hidden rounded-card", shapes[i])}>
            <Link href={`/p/${p.slug}`} className="group absolute inset-0 block" aria-label={`Shop the look: ${p.name}`}>
              <div className="absolute inset-0 transition-transform duration-700 ease-soft group-hover:scale-105">
                <CatalogImage image={p.images[1] ?? p.images[0]} sizes="(min-width: 640px) 25vw, 50vw" />
              </div>
              <span className="absolute inset-x-2 bottom-2 translate-y-1 rounded-full bg-pearl/92 px-3 py-2 text-center text-xs font-bold text-berry opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                Shop the look
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {instagram && (
        <div className="mt-8 text-center">
          <ButtonLink href={instagram} variant="secondary" target="_blank" rel="noopener noreferrer">
            Follow us on Instagram
          </ButtonLink>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------- Newsletter */

export function NewsletterSection() {
  return (
    <section aria-labelledby="news-title" className="container-pw py-10 md:py-14">
      <div className="reveal relative overflow-hidden rounded-[2rem] bg-berry px-6 py-12 text-center text-white sm:px-12 md:py-16">
        <Butterflies
          butterflies={[
            { top: "14%", left: "6%", size: 30, rotate: 12, duration: 15, delay: -2, drift: [12, -14, 20, -24, -6, -12], tone: "blush" },
            { top: "62%", left: "88%", size: 26, rotate: -10, duration: 17, delay: -7, drift: [-14, -12, -20, -26, 6, -10], tone: "gold", desktopOnly: true },
          ]}
        />
        <div className="relative mx-auto max-w-xl">
          <h2 id="news-title" className="text-h2 text-white">
            Get a Little Pretty in Your Inbox.
          </h2>
          <p className="mt-3 text-white/90">New drops, lovely finds and exclusive offers.</p>
          <div className="mx-auto mt-8 max-w-lg text-left">
            <NewsletterForm tone="dark" />
          </div>
        </div>
      </div>
    </section>
  );
}
