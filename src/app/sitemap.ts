import type { MetadataRoute } from "next";
import { getInfoPages } from "@/config/info-pages";
import { site } from "@/config/site";
import { categoryHref, listCategories, listCollections, listGroups, listProducts } from "@/server/services/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = (path: string) => new URL(path, site.url).toString();
  const [groups, categories, collections, products] = await Promise.all([listGroups(), listCategories(), listCollections(), listProducts()]);
  return [
    ...["/", "/shop", "/new-arrivals"].map((p) => ({ url: url(p) })),
    ...groups.map((g) => ({ url: url(`/shop/${g.slug}`) })),
    ...categories.map((c) => ({ url: url(categoryHref(c)) })),
    ...collections.map((c) => ({ url: url(`/edit/${c.slug}`) })),
    // Demo products are not indexed, so they are left out until real products exist.
    ...products.filter((p) => !p.isDemo).map((p) => ({ url: url(`/p/${p.slug}`) })),
    ...getInfoPages()
      .filter((p) => !p.legalReview)
      .map((p) => ({ url: url(`/${p.slug}`) })),
  ];
}
