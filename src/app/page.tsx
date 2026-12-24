import { Hero } from "@/components/home/hero";
import { Marquee } from "@/components/home/marquee";
import {
  Bestsellers,
  CampaignBanner,
  CustomerStories,
  LooksGallery,
  NewArrivals,
  NewsletterSection,
  PrettyEdit,
  ShopByBudget,
  ShopByCategory,
  WhyPrettywe,
  type CategoryTile,
} from "@/components/home/sections";
import {
  categoryHref,
  getBestsellers,
  getCategory,
  getCollectionProducts,
  getGroup,
  getNewArrivals,
  listCollections,
} from "@/server/services/catalog";
import { listApprovedReviews } from "@/server/services/reviews";

async function categoryTiles(): Promise<CategoryTile[]> {
  const [hair, gifts, jewellery, watches, charms, bags] = await Promise.all([
    getCategory("hair-accessories"),
    getCategory("gift-sets"),
    getGroup("jewellery"),
    getCategory("watches"),
    getCategory("bag-charms"),
    getCategory("bags"),
  ]);
  const tiles: (CategoryTile | null)[] = [
    hair ? { title: hair.name, description: hair.description, href: categoryHref(hair), image: hair.image } : null,
    gifts ? { title: gifts.name, description: gifts.description, href: categoryHref(gifts), image: gifts.image } : null,
    jewellery ? { title: jewellery.name, description: jewellery.description, href: "/shop/jewellery", image: jewellery.image } : null,
    watches ? { title: watches.name, description: watches.description, href: categoryHref(watches), image: watches.image } : null,
    charms ? { title: charms.name, description: charms.description, href: categoryHref(charms), image: charms.image } : null,
    bags ? { title: bags.name, description: bags.description, href: categoryHref(bags), image: bags.image } : null,
  ];
  return tiles.filter((t): t is CategoryTile => t !== null);
}
export default async function HomePage() {
  const [collections, newArrivals, bestsellers, tiles, reviews] = await Promise.all([
    listCollections(),
    getNewArrivals(8),
    getBestsellers(8),
    categoryTiles(),
    listApprovedReviews(),
  ]);
  const edits = await Promise.all(collections.map(async (c) => ({ ...c, products: await getCollectionProducts(c.slug, 4) })));

  return (
    <>
      <Hero />
      <Marquee items={["Everyday Pretty", "Soft Girl", "Date Night", "College Essentials", "Party Ready", "Little Luxuries"]} />
      <ShopByCategory tiles={tiles} />
      <PrettyEdit edits={edits} />
      <Bestsellers products={bestsellers} />
      <NewArrivals products={newArrivals} />
      <ShopByBudget />
      <CampaignBanner />
      <WhyPrettywe />
      <CustomerStories reviews={reviews} />
      <LooksGallery products={[...new Map([...bestsellers.slice(0, 3), ...newArrivals].map((p) => [p.id, p])).values()].slice(0, 6)} />
      <NewsletterSection />
    </>
  );
}
