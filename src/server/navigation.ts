import "server-only";

import type { CatalogImage } from "@/lib/catalog-types";
import { categoryHref, getCollection, getGroup } from "@/server/services/catalog";

export interface NavLink {
  label: string;
  href: string;
}

export interface NavItem extends NavLink {
  mega?: {
    columns: { title: string; links: NavLink[] }[];
    feature: { title: string; tagline: string; href: string; image: CatalogImage } | null;
  };
}

async function groupMega(group: "clothing" | "accessories" | "jewellery", featureSlug: string): Promise<NavItem["mega"]> {
  const [g, feature] = await Promise.all([getGroup(group), getCollection(featureSlug)]);
  if (!g) return undefined;
  return {
    columns: [
      {
        title: `Shop ${g.name}`,
        links: [{ label: `All ${g.name.toLowerCase()}`, href: `/shop/${group}` }, ...g.categories.map((c) => ({ label: c.name, href: categoryHref(c) }))],
      },
      {
        title: "The Pretty Edit",
        links: [
          { label: "New arrivals", href: "/new-arrivals" },
          { label: "Bestsellers", href: "/shop?sort=popular" },
          { label: "Under ₹999", href: `/shop/${group}?maxPrice=999` },
        ],
      },
    ],
    feature: feature ? { title: feature.name, tagline: feature.tagline, href: `/edit/${feature.slug}`, image: feature.image } : null,
  };
}

export async function getNavigation(): Promise<NavItem[]> {
  const [clothing, accessories, jewellery] = await Promise.all([
    groupMega("clothing", "everyday-pretty"),
    groupMega("accessories", "soft-girl"),
    groupMega("jewellery", "little-luxuries"),
  ]);
  return [
    { label: "Home", href: "/" },
    { label: "New Arrivals", href: "/new-arrivals" },
    { label: "Clothing", href: "/shop/clothing", mega: clothing },
    { label: "Accessories", href: "/shop/accessories", mega: accessories },
    { label: "Jewellery", href: "/shop/jewellery", mega: jewellery },
    { label: "Beauty", href: "/shop/beauty" },
    { label: "Gifts", href: "/shop/gifts" },
  ];
}
