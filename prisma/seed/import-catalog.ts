/**
 * Imports a product feed (Shopify `products.json`) and its photos as the real
 * PRETTYWE catalogue, and brands every image on the way in.
 *
 *   npm run catalog:import -- --feed /path/products.json --images /path/hairdoo_images
 *   add --dry to preview, --force to re-render images that already exist,
 *   and --resume <minutes> with --force to skip images re-rendered in the last N minutes
 *
 * What it does
 *   - Photos: every image becomes a 4:5, 1200x1500 JPEG with PRETTYWE colour
 *     grading and a small wordmark, written to public/products/<slug>/N.jpg.
 *     Other brands' names found by OCR (see REDACTIONS) are blurred out.
 *   - Brand art: hero, category tiles, collection tiles and the party banner
 *     are written to public/brand/.
 *   - Database: creates any missing categories and collections, and upserts products (isDemo = false).
 *     Stock is set only when a variant is first created, so re-running never
 *     overwrites real inventory. Demo products are left alone.
 *
 * Details the feed does not contain (GST rate, HSN code, material, care,
 * country of origin) are left empty or "To be confirmed". `npm run preflight`
 * lists them as launch blockers.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { access, mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import { scriptClient } from "./client";

const EXT = /\.(jpe?g|png|webp|avif)$/i;
const PHOTO = { w: 1200, h: 1500 };
const MAX_PHOTOS = 8;
const TBC = "To be confirmed";
const NEUTRAL = "#D9C7B8";
/** Colour name for products with nothing to choose; the product page hides the colour picker for it. */
const NO_CHOICE = "As shown";
const OUT = path.join(process.cwd(), "public");

/* ------------------------------------------------------------------ args */
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);
const DRY = flag("dry");
const FORCE = flag("force");
/** With --force, skip files already re-rendered in the last N minutes (resumes an interrupted run). */
const RESUME_MIN = Number(arg("resume") ?? 0);

/* ------------------------------------------------------------ categories */
interface CategoryDef {
  slug: string;
  group: "clothing" | "accessories" | "jewellery" | "beauty" | "gifts";
  name: string;
  description: string;
  /** Brand art file (public/brand/<file>); otherwise the category's first product photo is used. */
  art?: string;
}
const CATEGORIES: CategoryDef[] = [
  { slug: "hair-accessories", group: "accessories", name: "Hair Accessories", description: "Bows, claw clips and satin scrunchies.", art: "cat-hair.jpg" },
  { slug: "watches", group: "accessories", name: "Watches", description: "Delicate dials for every day.", art: "cat-watches.jpg" },
  { slug: "bags", group: "accessories", name: "Bags", description: "Mini bags, shoulder bags and everyday totes.", art: "cat-bags.jpg" },
  { slug: "bag-charms", group: "accessories", name: "Bag Charms & Plush", description: "Plush charms, keychains and little companions for your bag.", art: "cat-charms.jpg" },
  { slug: "necklaces", group: "jewellery", name: "Necklaces", description: "Dainty chains and layering pendants.", art: "cat-jewellery.jpg" },
  { slug: "rings", group: "jewellery", name: "Rings", description: "Stackable bands and statement pieces." },
  { slug: "jewellery-sets", group: "jewellery", name: "Jewellery Sets", description: "Matching sets in gift-ready boxes.", art: "cat-jewellery.jpg" },
  { slug: "gift-sets", group: "gifts", name: "Gift Sets", description: "Ready-to-give boxes of pretty things.", art: "cat-gifts.jpg" },
  { slug: "love-cards", group: "gifts", name: "Love Cards", description: "Little notes to tuck into any gift." },
  { slug: "home-decor", group: "gifts", name: "Lamps & Decor", description: "Cute lamps and shelf pieces for her space." },
];

/** First matching rule wins. Matched against the product handle and title. */
const CATEGORY_RULES: [RegExp, string][] = [
  [/hairpins-cardset/, "hair-accessories"],
  [/lamp|showpiece|dispenser/, "home-decor"],
  [/pendant|necklace/, "necklaces"],
  [/ring-with-box/, "rings"],
  [/jewellery-set/, "jewellery-sets"],
  [/watch/, "watches"],
  [/soft-toy/, "bag-charms"],
  [/hamper|gift-box|bouquet|basket|box-of-plushies/, "gift-sets"],
  [/\bcards?\b|card-\d|-cards?(-|$)|love-stack/, "love-cards"],
  [/handbag/, "bags"],
  [/hair-?claw/, "hair-accessories"],
  [/plush|teddy|elephant|cow|puppy|monster|santa|keychain|charm|crocs/, "bag-charms"],
  [/hair|claw|bow|scrunchie|clip|cuff|resin/, "hair-accessories"],
];

/* ----------------------------------------------------------- collections */
interface CollectionDef {
  slug: string;
  /** Used only when the collection does not exist yet. */
  name: string;
  tagline: string;
  art: string;
  categories: string[];
}
const COLLECTIONS: CollectionDef[] = [
  { slug: "everyday-pretty", name: "Everyday Pretty", tagline: "Easy pieces you will reach for daily.", art: "col-everyday-pretty.jpg", categories: ["hair-accessories"] },
  { slug: "soft-girl", name: "Soft Girl Collection", tagline: "Bows, blush tones and gentle textures.", art: "col-soft-girl.jpg", categories: ["hair-accessories", "bag-charms", "love-cards"] },
  { slug: "date-night", name: "Date Night Looks", tagline: "A little shine for evenings out.", art: "col-date-night.jpg", categories: ["jewellery-sets", "gift-sets", "necklaces"] },
  { slug: "college-essentials", name: "College Essentials", tagline: "Totes, tees and all-day comfort.", art: "col-college-essentials.jpg", categories: ["bag-charms", "home-decor", "love-cards", "bags"] },
  { slug: "party-ready", name: "Party Ready", tagline: "Statement earrings and heels that dance.", art: "col-party-ready.jpg", categories: ["watches", "jewellery-sets", "bags"] },
  { slug: "little-luxuries", name: "Little Luxuries", tagline: "Small treats that feel special.", art: "col-little-luxuries.jpg", categories: ["watches", "jewellery-sets", "rings", "necklaces"] },
];

/* ------------------------------------------------------------- brand art */
interface Art {
  out: string;
  from: string;
  w: number;
  h: number;
}
const ART: Art[] = [
  { out: "hero.jpg", from: "homepage/hairdoo-banner-bestseller-v2-mobile.jpg", w: 1200, h: 1440 },
  { out: "cat-hair.jpg", from: "homepage/hairdoo-banner-for-her-mobile.jpg", w: 1000, h: 1250 },
  { out: "cat-gifts.jpg", from: "homepage/hairdoo-category-hampers.jpg", w: 1000, h: 1250 },
  { out: "cat-jewellery.jpg", from: "homepage/hairdoo-category-jewellery.jpg", w: 1000, h: 1250 },
  { out: "cat-bags.jpg", from: "homepage/hairdoo-category-bagcharms.jpg", w: 1000, h: 1250 },
  { out: "cat-charms.jpg", from: "homepage/hairdoo-category-softtoys.jpg", w: 1000, h: 1250 },
  { out: "cat-watches.jpg", from: "homepage/2D23C4FA-4719-4B36-9ED6-07E42F9491CB.jpg", w: 1000, h: 1250 },
  { out: "cat-premium.jpg", from: "homepage/hairdoo-category-premium.jpg", w: 1000, h: 1250 },
  { out: "campaign-1.jpg", from: "homepage/hairdoo-banner-premium-mobile.jpg", w: 800, h: 1100 },
  { out: "campaign-2.jpg", from: "homepage/hairdoo-banner-jewellery-mobile.jpg", w: 800, h: 800 },
  { out: "campaign-3.jpg", from: "collections/WhatsAppImage2025-06-21at7.25.18PM.jpg", w: 800, h: 800 },
  { out: "col-everyday-pretty.jpg", from: "collections/WhatsAppImage2025-06-21at7.25.18PM.jpg", w: 1280, h: 800 },
  { out: "col-soft-girl.jpg", from: "homepage/hairdoo-banner-for-her-desktop.jpg", w: 1280, h: 800 },
  { out: "col-date-night.jpg", from: "homepage/hairdoo-banner-premium-desktop.jpg", w: 1280, h: 800 },
  { out: "col-college-essentials.jpg", from: "collections/rn-image_picker_lib_temp_f124812c-236a-4f90-8034-299d3edfbe84.jpg", w: 1280, h: 800 },
  { out: "col-party-ready.jpg", from: "homepage/hairdoo-banner-jewellery-desktop.jpg", w: 1280, h: 800 },
  { out: "col-little-luxuries.jpg", from: "homepage/hairdoo-banner-bestseller-v2-desktop.jpg", w: 1280, h: 800 },
];

/**
 * Third-party names found by OCR (macOS Vision) in the source photos.
 * Boxes are fractions of the raw image, origin bottom-left, as Vision reports them.
 * The two largest were widened by hand because Vision missed a word hidden behind the bow.
 */
const REDACTIONS: Record<string, { x: number; y: number; w: number; h: number }[]> = {
  "523012A8-1959-4B05-9FFD-F45DFC5D6453.jpg": [
    { x: 0.385, y: 0.712, w: 0.225, h: 0.052 }, // "HAIRD..." strip, partly hidden by the bow
    { x: 0.44, y: 0.385, w: 0.16, h: 0.035 }, // web address line
  ],
  "5E42ACC8-C086-4F8D-9F48-811364BCF485.jpg": [
    { x: 0.39, y: 0.67, w: 0.21, h: 0.09 },
    { x: 0.51, y: 0.28, w: 0.17, h: 0.06 },
  ],
  "A185F27E-1C47-45C7-8C7B-A9C038D18D34.jpg": [
    { x: 0.385, y: 0.712, w: 0.225, h: 0.052 }, // "HAIRD..." strip, partly hidden by the bow
    { x: 0.44, y: 0.385, w: 0.16, h: 0.035 }, // web address line
  ],
};

/* --------------------------------------------------------- image branding */
/** Small PRETTYWE wordmark with a gold sparkle; the SVG carries its own margin so it sits in the bottom-left corner (the zoom button is bottom-right). */
const wordmark = (w: number) => {
  const size = Math.round(w * 0.03);
  const margin = Math.round(w * 0.035);
  const textW = Math.round(size * 6.9);
  const width = margin + textW + size + margin;
  const height = margin + Math.round(size * 1.5) + margin;
  const baseline = margin + size;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <g font-family="Cormorant Garamond, Georgia, serif" font-weight="700" font-size="${size}" letter-spacing="${(size * 0.16).toFixed(1)}">
    <text x="${margin + 1.5}" y="${baseline + 1.5}" fill="#34302f" fill-opacity="0.35">PRETTYWE</text>
    <text x="${margin}" y="${baseline}" fill="#ffffff" fill-opacity="0.95">PRETTYWE</text>
  </g>
  <path transform="translate(${margin + textW + size * 0.15} ${margin - size * 0.1}) scale(${(size * 0.55 / 12).toFixed(3)})" d="M6 0l1.2 4.8L12 6l-4.8 1.2L6 12l-1.2-4.8L0 6l4.8-1.2z" fill="#c8a66a"/>
</svg>`;
  return Buffer.from(svg);
};

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

/** Blur out any listed text boxes in the raw pixels, before orientation is applied. */
async function redact(file: string): Promise<Buffer> {
  const boxes = REDACTIONS[path.basename(file)];
  const input = await readFile(file);
  if (!boxes) return input;
  const { width = 0, height = 0 } = await sharp(input).metadata();
  const patches = await Promise.all(
    boxes.map(async (b) => {
      const padX = Math.round(b.w * width * 0.08);
      const padY = Math.round(Math.max(b.h * height * 0.2, 8));
      const left = Math.max(0, Math.round(b.x * width) - padX);
      const top = Math.max(0, Math.round((1 - b.y - b.h) * height) - padY);
      const w = Math.min(width - left, Math.round(b.w * width) + padX * 2);
      const h = Math.min(height - top, Math.round(b.h * height) + padY * 2);
      return { input: await sharp(input).extract({ left, top, width: w, height: h }).blur(22).toBuffer(), left, top };
    }),
  );
  return sharp(input).composite(patches).toBuffer();
}

/** Render one source image into a PRETTYWE-branded JPEG of exactly w x h. `crop` always fills the frame (brand art); otherwise odd shapes are letterboxed. */
async function brand(file: string, dest: string, w: number, h: number, mark: boolean, crop = false) {
  if (!FORCE && (await exists(dest))) return;
  if (FORCE && RESUME_MIN > 0 && (await exists(dest)) && Date.now() - (await stat(dest)).mtimeMs < RESUME_MIN * 60_000) return;
  const oriented = await sharp(await redact(file), { failOn: "none" })
    .rotate()
    .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });
  const ratio = oriented.info.width / oriented.info.height;
  const target = w / h;
  let base: Sharp;
  if (crop || (ratio >= target * 0.78 && ratio <= target * 1.45)) {
    base = sharp(oriented.data).resize(w, h, { fit: "cover", position: sharp.strategy.attention });
  } else {
    // Far from the frame's shape: show the whole photo over a soft blur of itself.
    const backdrop = await sharp(oriented.data).resize(w, h, { fit: "cover" }).blur(28).modulate({ brightness: 1.06 }).toBuffer();
    const front = await sharp(oriented.data).resize(w, h, { fit: "inside" }).toBuffer();
    base = sharp(backdrop).composite([{ input: front, gravity: "centre" }]);
  }
  const graded = await base.modulate({ saturation: 1.05, brightness: 1.01 }).toBuffer();
  let img = sharp(graded);
  if (mark) img = img.composite([{ input: wordmark(w), gravity: "southwest" }]);
  await mkdir(path.dirname(dest), { recursive: true });
  await img.jpeg({ quality: 78, mozjpeg: true }).toFile(dest);
}

/* ------------------------------------------------------------- feed parsing */
interface FeedVariant {
  title: string;
  option1: string | null;
  price: string;
  compare_at_price: string | null;
  available: boolean;
}
interface FeedProduct {
  handle: string;
  title: string;
  body_html: string;
  product_type: string;
  published_at: string;
  options: { name: string; values: string[] }[];
  variants: FeedVariant[];
  images: { src: string }[];
}

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&(#39|rsquo|apos);/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

function cleanTitle(t: string): string {
  return t
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s*\(?\bcopy\b\)?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

const slugOf = (handle: string) =>
  decodeURIComponent(handle)
    .replace(/\p{Extended_Pictographic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .replace(/-copy$/, "");

function parseBody(html: string) {
  const paragraphs = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => decode(m[1])).filter(Boolean);
  const description = paragraphs[0] ?? "";
  const lead = decode(html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? "");
  const highlights: string[] = lead && /^combo includes/i.test(lead) ? [lead] : [];
  let perfectFor: string[] = [];
  for (const section of html.split(/<h3[^>]*>/i).slice(0)) {
    const [head, ...rest] = section.split(/<\/h3>/i);
    const isPerfect = rest.length > 0 && /perfect for/i.test(head);
    const items = [...section.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => decode(m[1])).filter(Boolean);
    if (isPerfect) perfectFor = items;
    else highlights.push(...items);
  }
  if (perfectFor.length) highlights.push(`Perfect for: ${perfectFor.join("; ")}`);
  const find = (label: RegExp) => highlights.find((h) => label.test(h))?.replace(label, "").trim();
  return {
    description: description || "",
    highlights: highlights.map((h) => h.slice(0, 200)).slice(0, 8),
    material: find(/^(quality|material):\s*/i) ?? TBC,
    care: find(/^care:\s*/i) ?? TBC,
  };
}

const COLOURS: Record<string, string> = {
  white: "#F5F1EC", black: "#2A2626", beige: "#D8C3A5", biege: "#D8C3A5", brown: "#8B5E3C", grey: "#A3A3A8", dark: "#3B3535",
  red: "#C0392B", yellow: "#F2C94C", orange: "#F2994A", pink: "#F4B6C2", "light pink": "#F8D7DE", green: "#6FA37A", blue: "#7FB0D9",
  purple: "#A98BC9", cream: "#F3E9D2", "red cherry": "#B64C55", "pink bear": "#F4B6C2",
};
const titleCase = (s: string) => s.trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace("Biege", "Beige");

interface VariantInput {
  size: string | null;
  colourName: string;
  colourHex: string;
  pricePaise: number;
  mrpPaise: number;
  inStock: boolean;
}
const paise = (s: string) => Math.round(Number(s) * 100);

function buildVariants(p: FeedProduct): VariantInput[] {
  const first = p.variants[0];
  const money = (v: FeedVariant) => {
    const price = paise(v.price);
    return { pricePaise: price, mrpPaise: Math.max(price, v.compare_at_price ? paise(v.compare_at_price) : price) };
  };
  const optionName = p.options[0]?.name ?? "Title";
  const single = (inStock: boolean): VariantInput[] => [{ size: null, colourName: NO_CHOICE, colourHex: NEUTRAL, inStock, ...money(first) }];
  if (p.variants.length === 1 || optionName === "Title") return single(p.variants.some((v) => v.available));
  // Many "style" names for one hamper: sell as one item.
  if (p.variants.length > 6 && p.variants.every((v) => v.price === first.price)) return single(p.variants.some((v) => v.available));
  const out: VariantInput[] = [];
  const seen = new Set<string>();
  for (const v of p.variants) {
    const label = titleCase(v.option1 ?? v.title);
    if (seen.has(label)) continue;
    seen.add(label);
    if (/^pack$/i.test(optionName)) out.push({ size: v.option1 ?? v.title, colourName: NO_CHOICE, colourHex: NEUTRAL, inStock: v.available, ...money(v) });
    else out.push({ size: null, colourName: label, colourHex: COLOURS[label.toLowerCase()] ?? NEUTRAL, inStock: v.available, ...money(v) });
  }
  return out;
}

function categoryFor(p: FeedProduct): string {
  const text = `${slugOf(p.handle)} ${p.title} ${p.product_type}`.toLowerCase();
  for (const [re, slug] of CATEGORY_RULES) if (re.test(text)) return slug;
  throw new Error(`No category rule for "${p.handle}". Add one to CATEGORY_RULES.`);
}

/* ----------------------------------------------------------------- photos */
async function sourceImages(root: string, p: FeedProduct): Promise<string[]> {
  const raw = decodeURIComponent(p.handle);
  const candidates = [raw, encodeURIComponent(raw), p.handle];
  let dir: string | undefined;
  for (const c of candidates) if (await exists(path.join(root, "products", c))) { dir = path.join(root, "products", c); break; }
  if (!dir) return [];
  const local = (await readdir(dir)).filter((f) => EXT.test(f));
  const byName = new Map(local.map((f) => [f, f]));
  const ordered: string[] = [];
  for (const im of p.images) {
    const name = decodeURIComponent(path.basename(im.src.split("?")[0]));
    if (byName.has(name)) {
      ordered.push(name);
      byName.delete(name);
    }
  }
  const rest = [...byName.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return [...ordered, ...rest].slice(0, MAX_PHOTOS).map((f) => path.join(dir!, f));
}

/* ------------------------------------------------------------------- main */
interface Photo {
  kind: "photo";
  src: string;
  width: number;
  height: number;
  alt: string;
}

async function main() {
  const feedPath = arg("feed") ?? process.env.CATALOG_FEED;
  const imageRoot = arg("images") ?? process.env.CATALOG_IMAGES;
  if (!feedPath || !imageRoot) throw new Error("Usage: npm run catalog:import -- --feed <products.json> --images <image folder> [--dry] [--force]");
  const feed = JSON.parse(await readFile(feedPath, "utf8")) as { products: FeedProduct[] };

  // 1. Brand art
  for (const a of ART) {
    const src = path.join(imageRoot, a.from);
    if (!(await exists(src))) throw new Error(`Missing source image: ${a.from}`);
    if (!DRY) await brand(src, path.join(OUT, "brand", a.out), a.w, a.h, false, true);
  }
  console.log(`${DRY ? "[dry] " : ""}Brand art: ${ART.length} images`);

  // 2. Products and their photos
  const prepared: {
    slug: string;
    name: string;
    category: string;
    description: string;
    highlights: string[];
    material: string;
    care: string;
    variants: VariantInput[];
    photos: Photo[];
    publishedAt: Date;
    popularity: number;
  }[] = [];
  const skipped: string[] = [];
  const noPrice: string[] = [];
  const slugs = new Set<string>();
  for (const [index, p] of feed.products.entries()) {
    const slug = slugOf(p.handle);
    if (slugs.has(slug)) throw new Error(`Duplicate slug "${slug}" for handle "${p.handle}".`);
    slugs.add(slug);
    if (p.variants.some((v) => !(Number(v.price) > 0))) {
      noPrice.push(p.handle);
      continue;
    }
    const files = await sourceImages(imageRoot, p);
    if (files.length === 0) {
      skipped.push(p.handle);
      continue;
    }
    const name = cleanTitle(p.title);
    const photos: Photo[] = [];
    for (const [i, file] of files.entries()) {
      const rel = `${i + 1}.jpg`;
      if (!DRY) await brand(file, path.join(OUT, "products", slug, rel), PHOTO.w, PHOTO.h, true);
      photos.push({ kind: "photo", src: `/products/${slug}/${rel}`, width: PHOTO.w, height: PHOTO.h, alt: `${name}, photo ${i + 1}` });
    }
    const body = parseBody(p.body_html);
    prepared.push({
      slug,
      name,
      category: categoryFor(p),
      description: body.description || name,
      highlights: body.highlights,
      material: body.material,
      care: body.care,
      variants: buildVariants(p),
      photos,
      publishedAt: new Date(p.published_at),
      popularity: 1000 - index,
    });
    console.log(`${DRY ? "[dry] " : ""}${slug}: ${photos.length} photo(s), ${prepared.at(-1)!.variants.length} variant(s) -> ${prepared.at(-1)!.category}`);
  }
  if (skipped.length) console.warn(`! No photos, skipped: ${skipped.join(", ")}`);
  if (noPrice.length) console.warn(`! Price is 0 in the feed, skipped (set a price, then re-run): ${noPrice.join(", ")}`);
  if (DRY) {
    console.log(`[dry] Would import ${prepared.length} products. Nothing written.`);
    return;
  }

  // 3. Database
  const db = scriptClient();
  try {
    const art = async (file: string): Promise<Photo> => {
      const { width, height } = await sharp(path.join(OUT, "brand", file)).metadata();
      return { kind: "photo", src: `/brand/${file}`, width: width!, height: height!, alt: "" };
    };
    const firstPhoto = (slug: string) => prepared.find((x) => x.category === slug)?.photos[0];

    const categoryIds = new Map<string, string>();
    const existing = new Map((await db.category.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));
    const maxOrder = (await db.category.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0;
    let order = maxOrder;
    for (const c of CATEGORIES) {
      const photo = c.art ? await art(c.art) : firstPhoto(c.slug);
      const image = photo ? { ...photo, alt: `${c.name}` } : undefined;
      const id = existing.get(c.slug);
      if (id) {
        // Existing categories keep their wording; only the picture changes.
        if (image) await db.category.update({ where: { id }, data: { image } });
        categoryIds.set(c.slug, id);
      } else if (image) {
        const row = await db.category.create({ data: { slug: c.slug, group: c.group, name: c.name, description: c.description, image, sortOrder: ++order } });
        categoryIds.set(c.slug, row.id);
      } else {
        throw new Error(`Category "${c.slug}" has no brand art and no products to take a photo from.`);
      }
    }

    const collectionIds = new Map((await db.collection.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));
    for (const [i, col] of COLLECTIONS.entries()) {
      const found = await db.collection.findUnique({ where: { slug: col.slug }, select: { id: true, name: true } });
      if (found) {
        // Existing collections keep their wording; only the picture changes.
        await db.collection.update({ where: { id: found.id }, data: { image: { ...(await art(col.art)), alt: found.name } } });
        collectionIds.set(col.slug, found.id);
      } else {
        const row = await db.collection.create({ data: { slug: col.slug, name: col.name, tagline: col.tagline, image: { ...(await art(col.art)), alt: col.name }, sortOrder: i } });
        collectionIds.set(col.slug, row.id);
      }
    }

    let created = 0;
    for (const p of prepared) {
      const data = {
        name: p.name,
        description: p.description,
        highlights: p.highlights,
        material: p.material,
        care: p.care,
        countryOfOrigin: TBC,
        images: p.photos as object[],
        popularity: p.popularity,
        publishedAt: p.publishedAt,
        status: "ACTIVE" as const,
        isDemo: false,
        categoryId: categoryIds.get(p.category)!,
      };
      const had = await db.product.findUnique({ where: { slug: p.slug }, select: { id: true } });
      const product = await db.product.upsert({ where: { slug: p.slug }, create: { slug: p.slug, ...data }, update: data });
      if (!had) created++;

      await db.productCollection.deleteMany({ where: { productId: product.id } });
      const cols = COLLECTIONS.filter((c) => c.categories.includes(p.category) && collectionIds.has(c.slug));
      await db.productCollection.createMany({
        data: cols.map((c, i) => ({ productId: product.id, collectionId: collectionIds.get(c.slug)!, sortOrder: i })),
      });

      const hash = createHash("sha1").update(p.slug).digest("hex").slice(0, 6).toUpperCase();
      const skus: string[] = [];
      for (const [i, v] of p.variants.entries()) {
        const sku = `PW-${hash}-${i + 1}`;
        skus.push(sku);
        const fields = { size: v.size, colourName: v.colourName, colourHex: v.colourHex, pricePaise: v.pricePaise, mrpPaise: v.mrpPaise, sortOrder: i, isActive: true };
        await db.variant.upsert({
          where: { sku },
          create: { sku, productId: product.id, stockOnHand: v.inStock ? 10 : 0, ...fields },
          update: fields,
        });
      }
      await db.variant.updateMany({ where: { productId: product.id, sku: { notIn: skus } }, data: { isActive: false } });
    }
    console.log(`Imported ${prepared.length} products (${created} new), ${CATEGORIES.length} categories, ${COLLECTIONS.length} collections.`);
    console.log("Pages refresh within the hour, or restart the server to see them now.");
  } finally {
    await db.$disconnect();
  }
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
