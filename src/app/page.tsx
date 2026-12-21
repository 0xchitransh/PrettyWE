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
  const [clothing, jewellery, beauty, bags, hair, footwear] = await Promise.all([
    getGroup("clothing"),
    getGroup("jewellery"),
    getGroup("beauty"),
    getCategory("bags"),
    getCategory("hair-accessories"),
    getCategory("footwear"),
  ]);
  const tiles: (CategoryTile | null)[] = [
    clothing ? { title: clothing.name, description: clothing.description, href: "/shop/clothing", image: clothing.image } : null,
    bags ? { title: bags.name, description: bags.description, href: categoryHref(bags), image: bags.image } : null,
    jewellery ? { title: jewellery.name, description: jewellery.description, href: "/shop/jewellery", image: jewellery.image } : null,
    hair ? { title: hair.name, description: hair.description, href: categoryHref(hair), image: hair.image } : null,
    footwear ? { title: footwear.name, description: footwear.description, href: categoryHref(footwear), image: footwear.image } : null,
    beauty ? { title: beauty.name, description: beauty.description, href: "/shop/beauty", image: beauty.image } : null,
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
      <LooksGallery products={[...bestsellers.slice(0, 3), ...newArrivals.slice(0, 3)]} />
      <NewsletterSection />
    </>
  );
}
