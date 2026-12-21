/**
 * DEMO CATALOGUE. Every product here is fictional and flagged `isDemo: true`.
 * Prices, stock and names are sample values for building and testing the store.
 * Loaded into PostgreSQL by `npm run db:seed`; `npm run db:remove-demo` removes it again.
 */

import type {
  Category,
  CatalogImage,
  Collection,
  Colour,
  Motif,
  Palette,
  Product,
  SizeGuideKey,
  Variant,
} from "@/lib/catalog-types";
import { rupees } from "@/lib/money";

const demo = (motif: Motif, palette: Palette, alt: string): CatalogImage => ({
  kind: "demo",
  motif,
  palette,
  alt,
});

export const categories: Category[] = [
  { slug: "dresses", group: "clothing", name: "Dresses", description: "Floaty midis, sweet minis and easy day dresses.", image: demo("dress", "blush", "Illustration of a blush midi dress") },
  { slug: "tops", group: "clothing", name: "Tops", description: "Puff sleeves, soft knits and everyday tees.", image: demo("top", "ivory", "Illustration of a puff-sleeve top") },
  { slug: "co-ords-skirts", group: "clothing", name: "Co-ords & Skirts", description: "Matching sets and skirts that swish.", image: demo("skirt", "rose", "Illustration of a pleated skirt") },
  { slug: "bags", group: "accessories", name: "Bags", description: "Mini bags, shoulder bags and everyday totes.", image: demo("bag", "berry", "Illustration of a structured mini bag") },
  { slug: "hair-accessories", group: "accessories", name: "Hair Accessories", description: "Bows, claw clips and satin scrunchies.", image: demo("bow", "blush", "Illustration of a satin hair bow") },
  { slug: "footwear", group: "accessories", name: "Footwear", description: "Ballet flats, block heels and pretty sandals.", image: demo("heels", "champagne", "Illustration of a block heel") },
  { slug: "watches", group: "accessories", name: "Watches", description: "Delicate dials for every day.", image: demo("watch", "champagne", "Illustration of a slim gold watch") },
  { slug: "sunglasses", group: "accessories", name: "Sunglasses", description: "Cat-eye, oval and oversized frames.", image: demo("sunglasses", "cherry", "Illustration of cat-eye sunglasses") },
  { slug: "earrings", group: "jewellery", name: "Earrings", description: "Huggies, drops and pearl studs.", image: demo("earrings", "champagne", "Illustration of pearl drop earrings") },
  { slug: "necklaces", group: "jewellery", name: "Necklaces", description: "Dainty chains and layering pendants.", image: demo("necklace", "ivory", "Illustration of a fine pendant necklace") },
  { slug: "rings", group: "jewellery", name: "Rings", description: "Stackable bands and statement pieces.", image: demo("ring", "rose", "Illustration of a stacking ring") },
  { slug: "beauty", group: "beauty", name: "Beauty", description: "Tints, compacts and little lifestyle treats.", image: demo("lipstick", "cherry", "Illustration of a lipstick") },
  { slug: "gift-sets", group: "gifts", name: "Gift Sets", description: "Ready-to-give boxes of pretty things.", image: demo("gift", "berry", "Illustration of a ribboned gift box") },
];


export const collections: Collection[] = [
  { slug: "everyday-pretty", name: "Everyday Pretty", tagline: "Easy pieces you will reach for daily.", image: demo("top", "ivory", "Illustration of a soft everyday top") },
  { slug: "soft-girl", name: "Soft Girl Collection", tagline: "Bows, blush tones and gentle textures.", image: demo("bow", "blush", "Illustration of a blush bow") },
  { slug: "date-night", name: "Date Night Looks", tagline: "A little shine for evenings out.", image: demo("dress", "berry", "Illustration of a berry slip dress") },
  { slug: "college-essentials", name: "College Essentials", tagline: "Totes, tees and all-day comfort.", image: demo("tote", "sage", "Illustration of a canvas tote") },
  { slug: "party-ready", name: "Party Ready", tagline: "Statement earrings and heels that dance.", image: demo("heels", "cherry", "Illustration of a party heel") },
  { slug: "little-luxuries", name: "Little Luxuries", tagline: "Small treats that feel special.", image: demo("watch", "champagne", "Illustration of a gold watch") },
];

const C = {
  blush: { name: "Blush", hex: "#E8BFC8" },
  berry: { name: "Berry", hex: "#762D43" },
  ivory: { name: "Ivory", hex: "#F3EBDF" },
  black: { name: "Black", hex: "#2A2626" },
  gold: { name: "Gold", hex: "#C8A66A" },
  silver: { name: "Silver", hex: "#C9C9CF" },
  cherry: { name: "Cherry", hex: "#B64C55" },
  sage: { name: "Sage", hex: "#A9B79E" },
  lilac: { name: "Lilac", hex: "#C9B6D9" },
  tan: { name: "Tan", hex: "#B98A62" },
  sky: { name: "Powder Blue", hex: "#B9CCDD" },
} satisfies Record<string, Colour>;

const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL"];
const SHOE_SIZES = ["UK 3", "UK 4", "UK 5", "UK 6", "UK 7"];

interface Spec {
  name: string;
  category: string;
  price: number;
  mrp?: number;
  colours: (keyof typeof C)[];
  sizes?: string[];
  /** Stock per variant; keyed `colour|size`. Unlisted variants default to 12. */
  stock?: Record<string, number>;
  /** Override price per colour (rupees). */
  colourPrice?: Partial<Record<keyof typeof C, number>>;
  motif: Motif;
  palettes: Palette[];
  description: string;
  highlights: string[];
  material: string;
  care: string;
  collections: string[];
  bestseller?: boolean;
  popularity: number;
  publishedAt: string;
  sizeGuide?: SizeGuideKey;
  returnEligible?: boolean;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function build(spec: Spec, index: number): Product {
  const slug = slugify(spec.name);
  const id = `demo-${String(index + 1).padStart(3, "0")}`;
  const sizes = spec.sizes ?? [null];
  const variants: Variant[] = [];
  for (const colourKey of spec.colours) {
    for (const size of sizes) {
      const key = `${colourKey}|${size ?? ""}`;
      const price = spec.colourPrice?.[colourKey] ?? spec.price;
      variants.push({
        sku: `PW-${id.slice(5)}-${colourKey.slice(0, 3).toUpperCase()}${size ? `-${size.replace(/\s/g, "")}` : ""}`,
        size,
        colour: C[colourKey],
        pricePaise: rupees(price),
        mrpPaise: rupees(Math.max(spec.mrp ?? price, price)),
        stock: spec.stock?.[key] ?? 12,
      });
    }
  }
  const images: CatalogImage[] = spec.palettes.map((palette, i) =>
    demo(
      spec.motif,
      palette,
      `${spec.name}${i === 0 ? "" : `, alternate view ${i}`} (demo illustration)`,
    ),
  );
  return {
    id,
    slug,
    name: spec.name,
    categorySlug: spec.category,
    description: spec.description,
    highlights: spec.highlights,
    material: spec.material,
    care: spec.care,
    countryOfOrigin: "India",
    images,
    variants,
    sizeGuide: spec.sizeGuide ?? null,
    returnEligible: spec.returnEligible ?? true,
    collections: spec.collections,
    bestsellerPinned: spec.bestseller ?? false,
    popularity: spec.popularity,
    publishedAt: spec.publishedAt,
    isDemo: true,
  };
}

const specs: Spec[] = [
  { name: "Rosette Tiered Midi Dress", category: "dresses", price: 1299, mrp: 1799, colours: ["blush", "ivory"], sizes: CLOTHING_SIZES, stock: { "blush|XS": 0, "ivory|XL": 2 }, motif: "dress", palettes: ["blush", "ivory"], description: "A soft tiered midi with a smocked bodice and tie straps. Light enough for summer brunches, pretty enough for weddings by day.", highlights: ["Smocked, stretchy bodice", "Adjustable tie straps", "Fully lined skirt"], material: "100% viscose", care: "Gentle hand wash in cold water. Dry in shade.", collections: ["everyday-pretty", "soft-girl"], bestseller: true, popularity: 96, publishedAt: "2026-11-02", sizeGuide: "clothing" },
  { name: "Berry Satin Slip Dress", category: "dresses", price: 1499, colours: ["berry", "black"], sizes: CLOTHING_SIZES, stock: { "berry|M": 1 }, motif: "dress", palettes: ["berry", "rose"], description: "A bias-cut satin slip with a cowl neckline that drapes beautifully. Dress it up with heels or down with a cardigan.", highlights: ["Bias cut for a fluid drape", "Cowl neckline", "Adjustable straps"], material: "Polyester satin", care: "Hand wash cold. Cool iron on reverse.", collections: ["date-night", "party-ready"], bestseller: true, popularity: 91, publishedAt: "2026-12-10", sizeGuide: "clothing" },
  { name: "Daisy Days Mini Dress", category: "dresses", price: 899, mrp: 1199, colours: ["sky", "ivory"], sizes: CLOTHING_SIZES, motif: "dress", palettes: ["ivory", "blush"], description: "A cotton mini scattered with tiny daisies, with puff sleeves and a sweet square neckline.", highlights: ["Square neckline", "Elasticated puff sleeves", "Side pockets"], material: "100% cotton", care: "Machine wash cold, gentle cycle.", collections: ["everyday-pretty", "college-essentials"], popularity: 74, publishedAt: "2026-09-18", sizeGuide: "clothing" },
  { name: "Puff Sleeve Poplin Top", category: "tops", price: 699, colours: ["ivory", "blush", "sky"], sizes: CLOTHING_SIZES, motif: "top", palettes: ["ivory", "blush"], description: "Crisp cotton poplin with romantic puff sleeves and a cropped, boxy fit that pairs with everything.", highlights: ["Cropped boxy fit", "Shell button back", "Breathable poplin"], material: "100% cotton poplin", care: "Machine wash cold. Warm iron.", collections: ["everyday-pretty", "college-essentials"], bestseller: true, popularity: 88, publishedAt: "2026-10-05", sizeGuide: "clothing" },
  { name: "Ribbon Tie Knit Cardigan", category: "tops", price: 1199, mrp: 1499, colours: ["blush", "lilac"], sizes: ["S", "M", "L"], stock: { "lilac|L": 0 }, motif: "top", palettes: ["rose", "blush"], description: "A cropped fine-knit cardigan that fastens with satin ribbons instead of buttons.", highlights: ["Satin ribbon ties", "Fine rib knit", "Cropped length"], material: "Acrylic-cotton blend knit", care: "Hand wash cold. Dry flat.", collections: ["soft-girl"], popularity: 81, publishedAt: "2026-12-14", sizeGuide: "clothing" },
  { name: "Everyday Scoop Neck Tee", category: "tops", price: 449, colours: ["ivory", "black", "blush"], sizes: CLOTHING_SIZES, motif: "top", palettes: ["ivory", "champagne"], description: "A soft, slightly fitted tee with a flattering scoop neck. The one you will buy in every colour.", highlights: ["Soft combed cotton", "Slightly fitted", "Scoop neckline"], material: "100% combed cotton jersey", care: "Machine wash cold. Do not tumble dry.", collections: ["everyday-pretty", "college-essentials"], popularity: 79, publishedAt: "2026-08-21", sizeGuide: "clothing" },
  { name: "Pleated Tennis Skirt", category: "co-ords-skirts", price: 799, colours: ["ivory", "black"], sizes: CLOTHING_SIZES, motif: "skirt", palettes: ["ivory", "rose"], description: "A crisp pleated mini with built-in shorts, so you can run for the bus without a second thought.", highlights: ["Built-in shorts", "Knife pleats", "Side zip"], material: "Polyester twill", care: "Machine wash cold. Cool iron.", collections: ["college-essentials", "everyday-pretty"], popularity: 72, publishedAt: "2026-09-02", sizeGuide: "clothing" },
  { name: "Gingham Bow Co-ord Set", category: "co-ords-skirts", price: 1699, mrp: 2199, colours: ["blush", "sky"], sizes: ["XS", "S", "M", "L"], stock: { "sky|XS": 0, "sky|S": 0 }, motif: "skirt", palettes: ["blush", "ivory"], description: "A cropped bow-front top with a matching A-line skirt in soft gingham. Wear together or apart.", highlights: ["Two-piece set", "Bow front detail", "Concealed side zip"], material: "Cotton blend", care: "Hand wash cold. Dry in shade.", collections: ["soft-girl", "date-night"], popularity: 77, publishedAt: "2026-12-01", sizeGuide: "clothing" },
  { name: "Petite Quilted Shoulder Bag", category: "bags", price: 1399, mrp: 1899, colours: ["berry", "ivory", "black"], motif: "bag", palettes: ["berry", "ivory"], description: "A structured quilted bag with a gold-tone chain strap and room for your phone, keys and a lip tint.", highlights: ["Fits most phones", "Detachable chain strap", "Magnetic flap"], material: "Vegan leather (PU)", care: "Wipe clean with a dry cloth.", collections: ["date-night", "little-luxuries"], bestseller: true, popularity: 94, publishedAt: "2026-10-28", returnEligible: true },
  { name: "Canvas Everyday Tote", category: "bags", price: 599, colours: ["ivory", "sage"], motif: "tote", palettes: ["sage", "ivory"], description: "A sturdy canvas tote with an inner zip pocket, sized for a laptop up to 14 inches.", highlights: ["Fits a 14-inch laptop", "Inner zip pocket", "Reinforced handles"], material: "Heavy cotton canvas", care: "Spot clean. Hand wash cold if needed.", collections: ["college-essentials", "everyday-pretty"], popularity: 83, publishedAt: "2026-07-30" },
  { name: "Bow Clasp Mini Bag", category: "bags", price: 1199, colours: ["blush", "cherry"], stock: { "cherry|": 0 }, motif: "bag", palettes: ["blush", "cherry"], description: "A little top-handle bag finished with a sculpted bow clasp. Small, sweet and surprisingly roomy.", highlights: ["Top handle and long strap", "Sculpted bow clasp", "Lined interior"], material: "Vegan leather (PU)", care: "Wipe clean with a dry cloth.", collections: ["soft-girl", "party-ready"], popularity: 86, publishedAt: "2026-12-12" },
  { name: "Satin Ribbon Hair Bow", category: "hair-accessories", price: 249, colours: ["blush", "berry", "black", "ivory"], motif: "bow", palettes: ["blush", "berry"], description: "An oversized satin bow on a sturdy clip. The quickest way to make a plain ponytail look finished.", highlights: ["Strong alligator clip", "Oversized satin bow", "Lightweight"], material: "Satin, metal clip", care: "Spot clean only.", collections: ["soft-girl", "everyday-pretty"], bestseller: true, popularity: 97, publishedAt: "2026-08-12", returnEligible: false },
  { name: "Pearl Claw Clip", category: "hair-accessories", price: 299, colours: ["ivory", "gold"], colourPrice: { gold: 349 }, motif: "clip", palettes: ["ivory", "champagne"], description: "A medium claw clip studded with faux pearls that holds thick hair all day.", highlights: ["Holds medium to thick hair", "Faux pearl detail", "Strong spring"], material: "Acetate, faux pearls", care: "Wipe with a soft cloth.", collections: ["everyday-pretty", "soft-girl"], popularity: 85, publishedAt: "2026-11-20", returnEligible: false },
  { name: "Silk-Feel Scrunchie Trio", category: "hair-accessories", price: 349, colours: ["blush", "lilac"], motif: "scrunchie", palettes: ["blush", "rose"], description: "Three gentle, crease-free scrunchies in coordinating tones.", highlights: ["Set of three", "Gentle on hair", "Crease-free hold"], material: "Polyester satin", care: "Hand wash cold.", collections: ["college-essentials", "soft-girl"], popularity: 70, publishedAt: "2026-12-16", returnEligible: false },
  { name: "Mary Jane Ballet Flats", category: "footwear", price: 1099, mrp: 1399, colours: ["black", "blush"], sizes: SHOE_SIZES, stock: { "blush|UK 3": 0, "blush|UK 7": 1 }, motif: "flats", palettes: ["blush", "ivory"], description: "Soft ballet flats with a buckled strap and a cushioned insole made for all-day walking.", highlights: ["Cushioned insole", "Buckle strap", "Flexible sole"], material: "Vegan leather upper, TPR sole", care: "Wipe clean. Store in the dust bag.", collections: ["everyday-pretty", "soft-girl"], popularity: 80, publishedAt: "2026-10-14", sizeGuide: "footwear" },
  { name: "Champagne Block Heels", category: "footwear", price: 1599, colours: ["gold", "ivory"], sizes: SHOE_SIZES, motif: "heels", palettes: ["champagne", "ivory"], description: "A 6 cm block heel with a slim ankle strap, steady enough for a whole night of dancing.", highlights: ["6 cm block heel", "Padded footbed", "Adjustable ankle strap"], material: "Metallic PU upper, rubber sole", care: "Wipe clean with a dry cloth.", collections: ["party-ready", "date-night"], popularity: 76, publishedAt: "2026-11-25", sizeGuide: "footwear" },
  { name: "Petal Dial Bracelet Watch", category: "watches", price: 1899, mrp: 2499, colours: ["gold", "silver"], motif: "watch", palettes: ["champagne", "ivory"], description: "A slim bracelet watch with a mother-of-pearl effect dial and a petal-shaped case.", highlights: ["Quartz movement", "Adjustable bracelet", "Splash resistant (not for swimming)"], material: "Alloy case and bracelet", care: "Avoid water and perfume. Wipe with a soft cloth.", collections: ["little-luxuries"], bestseller: true, popularity: 84, publishedAt: "2026-09-29" },
  { name: "Minimal Leather Strap Watch", category: "watches", price: 1499, colours: ["tan", "black"], motif: "watch", palettes: ["ivory", "rose"], description: "A clean round dial on a soft strap. Quiet, classic and easy to wear every day.", highlights: ["Quartz movement", "Soft strap", "Gold-tone case"], material: "Alloy case, PU strap", care: "Keep away from water.", collections: ["college-essentials", "little-luxuries"], popularity: 68, publishedAt: "2026-08-03" },
  { name: "Cat-Eye Sunglasses", category: "sunglasses", price: 799, colours: ["black", "cherry"], motif: "sunglasses", palettes: ["cherry", "blush"], description: "Retro cat-eye frames with UV400 lenses and a lightweight feel.", highlights: ["UV400 lenses", "Lightweight frame", "Comes with a pouch"], material: "Acetate frame, polycarbonate lenses", care: "Clean with the included cloth.", collections: ["party-ready", "everyday-pretty"], popularity: 78, publishedAt: "2026-10-22" },
  { name: "Soft Oval Sunglasses", category: "sunglasses", price: 699, colours: ["tan", "blush"], motif: "sunglasses", palettes: ["champagne", "rose"], description: "Gently rounded oval frames in warm, flattering tones.", highlights: ["UV400 lenses", "Spring hinges"], material: "Acetate frame, polycarbonate lenses", care: "Clean with a microfibre cloth.", collections: ["college-essentials"], popularity: 62, publishedAt: "2026-07-18" },
  { name: "Pearl Drop Huggie Earrings", category: "earrings", price: 499, mrp: 699, colours: ["gold", "silver"], motif: "earrings", palettes: ["champagne", "ivory"], description: "Small hoop huggies with a single freshwater-style pearl drop. Comfortable enough to sleep in.", highlights: ["Hypoallergenic posts", "Anti-tarnish coating", "Lightweight"], material: "Brass with 18k gold-tone plating, faux pearl", care: "Avoid water and perfume. Store in the pouch.", collections: ["everyday-pretty", "little-luxuries"], bestseller: true, popularity: 95, publishedAt: "2026-09-10", returnEligible: false },
  { name: "Heart Charm Drop Earrings", category: "earrings", price: 449, colours: ["gold"], motif: "earrings", palettes: ["blush", "champagne"], description: "Tiny enamel hearts swinging from fine chains. A little playful, a lot pretty.", highlights: ["Enamel hearts", "Hypoallergenic hooks"], material: "Brass with gold-tone plating, enamel", care: "Avoid water and perfume.", collections: ["soft-girl", "date-night"], popularity: 82, publishedAt: "2026-12-18", returnEligible: false },
  { name: "Statement Crystal Chandelier Earrings", category: "earrings", price: 899, colours: ["gold", "silver"], stock: { "silver|": 0 }, motif: "earrings", palettes: ["berry", "champagne"], description: "Cascading crystal drops for weddings, parties and every reason to sparkle.", highlights: ["Glass crystals", "Secure push backs"], material: "Alloy, glass crystals", care: "Store separately to avoid scratches.", collections: ["party-ready"], popularity: 73, publishedAt: "2026-11-08", returnEligible: false },
  { name: "Initial Pendant Necklace", category: "necklaces", price: 599, colours: ["gold", "silver"], motif: "necklace", palettes: ["ivory", "champagne"], description: "A dainty chain with a tiny pendant. Personalised initials arrive in a later release; this demo version is plain.", highlights: ["16 inch chain with 2 inch extender", "Anti-tarnish coating"], material: "Stainless steel with gold-tone PVD plating", care: "Wipe after wear. Store dry.", collections: ["everyday-pretty", "little-luxuries"], popularity: 87, publishedAt: "2026-10-01", returnEligible: false },
  { name: "Layered Pearl Choker", category: "necklaces", price: 749, mrp: 999, colours: ["ivory"], motif: "necklace", palettes: ["blush", "ivory"], description: "Two delicate strands, one of faux pearls and one of fine chain, pre-layered so they never tangle.", highlights: ["Pre-layered", "Lobster clasp"], material: "Brass, faux pearls", care: "Avoid water and perfume.", collections: ["soft-girl", "date-night"], popularity: 75, publishedAt: "2026-12-05", returnEligible: false },
  { name: "Stacking Ring Set", category: "rings", price: 549, colours: ["gold", "silver"], sizes: ["6", "7", "8"], motif: "ring", palettes: ["champagne", "rose"], description: "Five slim rings, plain, twisted and crystal-set, made for stacking.", highlights: ["Set of five", "Mix and match"], material: "Brass with plating, cubic zirconia", care: "Remove before washing hands.", collections: ["college-essentials", "party-ready"], popularity: 71, publishedAt: "2026-09-25", sizeGuide: "rings", returnEligible: false },
  { name: "Velvet Matte Lip Tint", category: "beauty", price: 399, colours: ["cherry", "blush", "berry"], motif: "lipstick", palettes: ["cherry", "blush"], description: "A lightweight lip and cheek tint with a soft-blur matte finish.", highlights: ["Lip and cheek use", "Lightweight feel", "Buildable colour"], material: "See ingredient list on pack (demo)", care: "Close cap tightly. Store below 30°C.", collections: ["everyday-pretty", "date-night"], bestseller: true, popularity: 92, publishedAt: "2026-11-14", returnEligible: false },
  { name: "Pressed Glow Compact", category: "beauty", price: 549, colours: ["gold"], motif: "compact", palettes: ["champagne", "blush"], description: "A travel compact with a soft champagne highlighter and a mirror in the lid.", highlights: ["Built-in mirror", "Pocket size"], material: "See ingredient list on pack (demo)", care: "Keep the lid closed when not in use.", collections: ["little-luxuries", "party-ready"], popularity: 66, publishedAt: "2026-12-08", returnEligible: false },
  { name: "Rose Petal Soy Candle", category: "beauty", price: 649, colours: ["blush"], motif: "candle", palettes: ["blush", "rose"], description: "A small hand-poured soy candle with a soft rose and vanilla scent.", highlights: ["Approx. 25 hour burn time", "Reusable glass jar"], material: "Soy wax, cotton wick", care: "Trim wick before lighting. Never leave unattended.", collections: ["little-luxuries"], popularity: 64, publishedAt: "2026-10-09", returnEligible: false },
  { name: "Little Pretty Gift Box", category: "gift-sets", price: 1299, mrp: 1549, colours: ["blush"], motif: "gift", palettes: ["berry", "blush"], description: "A ribboned box with a hair bow, pearl huggies and a lip tint, ready to give.", highlights: ["Three pieces", "Gift-ready box", "Add a note at checkout (coming soon)"], material: "Mixed (see individual items)", care: "See individual items.", collections: ["little-luxuries", "soft-girl"], bestseller: true, popularity: 89, publishedAt: "2026-12-15", returnEligible: false },
  { name: "Date Night Jewellery Set", category: "gift-sets", price: 1099, colours: ["gold"], stock: { "gold|": 3 }, motif: "gift", palettes: ["cherry", "champagne"], description: "Heart drop earrings and a layered choker, boxed together.", highlights: ["Two pieces", "Gift-ready box"], material: "Brass, faux pearls, enamel", care: "Avoid water and perfume.", collections: ["date-night", "party-ready"], popularity: 69, publishedAt: "2026-11-30", returnEligible: false },
];

export const products: Product[] = specs.map(build);

