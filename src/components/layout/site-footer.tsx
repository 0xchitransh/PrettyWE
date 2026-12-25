import Link from "next/link";
import { business } from "@/config/business";
import { site } from "@/config/site";
import { MotionToggle } from "@/components/motion/motion-toggle";
import { NewsletterForm } from "@/components/newsletter/newsletter-form";
import { SparkleRule } from "@/components/ui/primitives";
import { listGroups } from "@/server/services/catalog";
import { Logo } from "./logo";

const otherColumns = [
  {
    title: "PRETTYWE",
    links: [
      { label: "About PRETTYWE", href: "/about" },
      { label: "Contact Us", href: "/contact" },
      { label: "FAQs", href: "/faqs" },
      { label: "Grievance Redressal", href: "/grievance" },
    ],
  },
  {
    title: "Policies",
    links: [
      { label: "Shipping Policy", href: "/shipping" },
      { label: "Return & Refund Policy", href: "/returns" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms & Conditions", href: "/terms" },
    ],
  },
];

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function PinterestIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.3-5.4s-.3-.7-.3-1.6c0-1.5.9-2.7 2-2.7.9 0 1.4.7 1.4 1.6 0 1-.6 2.4-.9 3.7-.3 1.1.6 2 1.7 2 2 0 3.5-2.1 3.5-5.2 0-2.7-2-4.6-4.7-4.6-3.2 0-5.1 2.4-5.1 4.9 0 1 .4 2 .9 2.6.1.1.1.2.1.3l-.3 1.4c0 .2-.2.3-.4.2-1.4-.7-2.3-2.7-2.3-4.4 0-3.6 2.6-6.9 7.5-6.9 3.9 0 7 2.8 7 6.6 0 3.9-2.5 7.1-5.9 7.1-1.2 0-2.2-.6-2.6-1.3l-.7 2.7c-.3 1-1 2.2-1.4 3A10 10 0 1 0 12 2Z" />
    </svg>
  );
}

export async function SiteFooter() {
  const { instagram, pinterest } = business.social;
  // Only list shop sections that have products, so the footer never links to an empty page.
  const groups = (await listGroups()).filter((g) => g.categories.length > 0);
  const columns = [
    {
      title: "Shop",
      links: [{ label: "New Arrivals", href: "/new-arrivals" }, ...groups.map((g) => ({ label: g.name, href: `/shop/${g.slug}` }))],
    },
    ...otherColumns,
  ];
  return (
    <footer className="mt-20 border-t border-line bg-pearl pb-24 md:pb-0">
      <div className="container-pw grid gap-12 py-14 lg:grid-cols-[1.2fr_2fr]">
        <div className="space-y-5">
          <Logo variant="stacked" className="-ml-1" />
          <p className="max-w-sm text-muted">{site.tagline} Curated fashion and lifestyle pieces for girls and women in India.</p>
          <div className="max-w-md">
            <p className="mb-3 font-serif text-xl text-berry">Get a little pretty in your inbox</p>
            <NewsletterForm compact />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="eyebrow mb-4">{col.title}</p>
              <ul className="space-y-1">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="inline-flex min-h-10 items-center text-[0.95rem] text-espresso hover:text-berry">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <div className="col-span-2 sm:col-span-3">
            <p className="eyebrow mb-3">We accept</p>
            <ul className="flex flex-wrap gap-2" aria-label="Payment methods">
              {business.acceptedPaymentMethods.map((m) => (
                <li key={m} className="rounded-full border border-line bg-ivory px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-espresso">
                  {m}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">Online payments are processed securely by Razorpay. We never store card details.</p>
          </div>
        </div>
      </div>

      <SparkleRule />

      <div className="container-pw flex flex-col gap-4 py-8 text-sm text-muted md:flex-row md:items-center md:justify-between">
        <p>
          © {"2026"} {business.legalEntityName ?? "PRETTYWE"}. All products shown are demonstration items until launch.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {instagram && (
            <a href={instagram} target="_blank" rel="noopener noreferrer" aria-label="PRETTYWE on Instagram" className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-blush-soft hover:text-berry">
              <InstagramIcon />
            </a>
          )}
          {pinterest && (
            <a href={pinterest} target="_blank" rel="noopener noreferrer" aria-label="PRETTYWE on Pinterest" className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-blush-soft hover:text-berry">
              <PinterestIcon />
            </a>
          )}
          {!instagram && !pinterest && <span className="text-xs">Instagram and Pinterest links coming soon</span>}
          <MotionToggle />
        </div>
      </div>
    </footer>
  );
}
