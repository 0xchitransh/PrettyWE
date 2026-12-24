/**
 * Attaches real photos to products: `npm run photos:apply`
 *
 * Put files in public/products/<product-slug>/ (jpg, jpeg, png, webp or avif).
 * They are ordered by file name, so name them 1.jpg, 2.jpg, ... (first = main image).
 * Re-running replaces that product's images. Products with no folder are left alone.
 *
 *   --dry         show what would change, write nothing
 *   --mark-real   also remove the "Demo" label from products that got photos
 *
 * Product slugs: `npm run photos:apply -- --list`.
 */
import "dotenv/config";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { scriptClient } from "./client";

const ROOT = path.join(process.cwd(), "public", "products");
const EXT = /\.(jpe?g|png|webp|avif)$/i;
const WARN_BYTES = 1_500_000;

async function folders(): Promise<string[]> {
  try {
    return (await readdir(ROOT, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }
}

async function main() {
  const dry = process.argv.includes("--dry");
  const markReal = process.argv.includes("--mark-real");
  const db = scriptClient();
  try {
    const products = await db.product.findMany({ select: { id: true, slug: true, name: true } });
    if (process.argv.includes("--list")) {
      for (const p of products) console.log(`${p.slug}  (${p.name})`);
      return;
    }
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    const dirs = await folders();
    if (dirs.length === 0) console.log(`No folders found in ${ROOT}. Create public/products/<product-slug>/ and add photos.`);
    let updated = 0;
    for (const slug of dirs.sort()) {
      const product = bySlug.get(slug);
      if (!product) {
        console.warn(`! public/products/${slug}: no product with this slug (see --list). Skipped.`);
        continue;
      }
      const files = (await readdir(path.join(ROOT, slug))).filter((f) => EXT.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      if (files.length === 0) continue;
      const images = [];
      for (const [i, file] of files.entries()) {
        const full = path.join(ROOT, slug, file);
        const { width, height } = await sharp(full).metadata();
        if (!width || !height) throw new Error(`Can't read dimensions of ${full}`);
        if ((await stat(full)).size > WARN_BYTES) console.warn(`! ${slug}/${file} is over 1.5 MB. Next.js will resize it, but smaller originals load faster.`);
        images.push({ kind: "photo" as const, src: `/products/${encodeURIComponent(slug)}/${encodeURIComponent(file)}`, width, height, alt: `${product.name}, photo ${i + 1}` });
      }
      console.log(`${dry ? "[dry] " : ""}${slug}: ${images.length} photo(s)`);
      if (!dry) await db.product.update({ where: { id: product.id }, data: { images, ...(markReal ? { isDemo: false } : {}) } });
      updated++;
    }
    console.log(`${dry ? "Would update" : "Updated"} ${updated} product(s). ${dry ? "" : "Pages refresh within the hour, or restart the server to see them now."}`);
  } finally {
    await db.$disconnect();
  }
}
void main();
