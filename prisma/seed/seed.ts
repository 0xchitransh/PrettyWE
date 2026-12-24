/**
 * Loads the DEMO catalogue into the database. Safe to run repeatedly: rows are
 * upserted by slug/SKU. Stock is only set when a variant is first created,
 * unless you pass --reset-stock, so re-seeding never clobbers real inventory.
 *
 *   npm run db:seed
 *   npm run db:seed -- --reset-stock
 */
import type { PrismaClient } from "../../src/generated/prisma/client";
import { scriptClient } from "./client";
import { categories, collections, products } from "./demo-data";

export async function seedDemo(db: PrismaClient, { resetStock = false } = {}) {
  for (const [i, c] of categories.entries()) {
    await db.category.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, group: c.group, name: c.name, description: c.description, image: c.image as object, sortOrder: i },
      update: { group: c.group, name: c.name, description: c.description, image: c.image as object, sortOrder: i },
    });
  }
  for (const [i, c] of collections.entries()) {
    await db.collection.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, name: c.name, tagline: c.tagline, image: c.image as object, sortOrder: i },
      update: { name: c.name, tagline: c.tagline, image: c.image as object, sortOrder: i },
    });
  }
  const categoryIds = new Map((await db.category.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));
  const collectionIds = new Map((await db.collection.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));

  for (const p of products) {
    const data = {
      name: p.name,
      description: p.description,
      highlights: p.highlights,
      material: p.material,
      care: p.care,
      countryOfOrigin: p.countryOfOrigin,
      images: p.images as object[],
      sizeGuide: p.sizeGuide,
      returnEligible: p.returnEligible,
      bestsellerPinned: p.bestsellerPinned,
      popularity: p.popularity,
      publishedAt: new Date(`${p.publishedAt}T00:00:00Z`),
      status: "ACTIVE" as const,
      isDemo: true,
      categoryId: categoryIds.get(p.categorySlug)!,
    };
    // Re-seeding must not wipe real photos attached with `npm run photos:apply`.
    const existing = await db.product.findUnique({ where: { slug: p.slug }, select: { images: true } });
    const hasPhotos = Array.isArray(existing?.images) && (existing.images as { kind?: string }[]).some((i) => i.kind === "photo");
    const product = await db.product.upsert({ where: { slug: p.slug }, create: { id: p.id, slug: p.slug, ...data }, update: hasPhotos ? { ...data, images: undefined } : data });

    await db.productCollection.deleteMany({ where: { productId: product.id } });
    await db.productCollection.createMany({
      data: p.collections.map((slug, i) => ({ productId: product.id, collectionId: collectionIds.get(slug)!, sortOrder: i })),
    });

    for (const [i, v] of p.variants.entries()) {
      const fields = { size: v.size, colourName: v.colour.name, colourHex: v.colour.hex, pricePaise: v.pricePaise, mrpPaise: v.mrpPaise, sortOrder: i, isActive: true };
      await db.variant.upsert({
        where: { sku: v.sku },
        create: { sku: v.sku, productId: product.id, stockOnHand: v.stock, ...fields },
        update: resetStock ? { ...fields, stockOnHand: v.stock, stockReserved: 0 } : fields,
      });
    }
  }
  return { categories: categories.length, collections: collections.length, products: products.length };
}

async function main() {
  const db = scriptClient();
  try {
    const counts = await seedDemo(db, { resetStock: process.argv.includes("--reset-stock") });
    console.log(`Seeded DEMO catalogue: ${counts.products} products, ${counts.categories} categories, ${counts.collections} collections.`);
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("prisma/seed/seed.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
