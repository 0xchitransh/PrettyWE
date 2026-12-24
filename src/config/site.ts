import { business } from "./business";
import { formatINR } from "@/lib/money";

export const site = {
  name: "PRETTYWE",
  tagline: "A Little Magic in Every Detail.",
  description:
    "PRETTYWE is a feminine fashion and lifestyle boutique: clothing, bags, jewellery, hair accessories, footwear and beauty, curated for girls and women in India.",
  /** Public origin, used for canonical URLs, sitemap and Open Graph. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  locale: "en_IN",
};

/** Announcement messages. Ones that depend on an unknown policy are left out. */
export function announcementMessages(): string[] {
  const messages = ["Welcome to PRETTYWE.", "Your first order deserves something pretty.", "Discover our latest arrivals."];
  const threshold = business.shipping.freeShippingThresholdPaise;
  if (threshold != null) messages.push(`Free shipping on orders above ${formatINR(threshold)}.`);
  if (business.firstOrderOffer) messages.push(business.firstOrderOffer.description);
  return messages;
}

export const hero = {
  eyebrow: "A Little Magic in Every Detail",
  headline: "Find Your Kind of Pretty.",
  subheading: "From everyday favourites to little statement pieces, discover everything you love in one place.",
  primaryCta: { label: "Shop now", href: "/shop" },
  secondaryCta: { label: "Explore new arrivals", href: "/new-arrivals" },
  /** Campaign photography. When set, it replaces the illustrated composition. */
  photo: {
    src: "/brand/hero.jpg",
    width: 1200,
    height: 1440,
    alt: "A gift box of claw clips, satin bows and scrunchies on champagne silk with ribbons",
  } as null | { src: string; width: number; height: number; alt: string },
};

export const budgetEdits = [
  { label: "Under ₹499", note: "Little treats", href: "/shop?maxPrice=499", tone: "blush" },
  { label: "Under ₹999", note: "Everyday finds", href: "/shop?maxPrice=999", tone: "ivory" },
  { label: "Under ₹1,499", note: "Treat yourself", href: "/shop?maxPrice=1499", tone: "champagne" },
  { label: "Premium Picks", note: "Little luxuries", href: "/shop?minPrice=1500&sort=price-desc", tone: "berry" },
] as const;
