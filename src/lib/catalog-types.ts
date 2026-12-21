import type { Paise } from "./money";

export type Motif =
  | "dress"
  | "top"
  | "skirt"
  | "bag"
  | "tote"
  | "earrings"
  | "necklace"
  | "ring"
  | "bow"
  | "clip"
  | "scrunchie"
  | "heels"
  | "flats"
  | "watch"
  | "sunglasses"
  | "lipstick"
  | "compact"
  | "gift"
  | "candle";

export type Palette = "blush" | "berry" | "ivory" | "champagne" | "cherry" | "rose" | "sage";

/** Original illustrated placeholder. Replaced by real photography later. */
export interface DemoImage {
  kind: "demo";
  motif: Motif;
  palette: Palette;
  alt: string;
}

/** Real product photo (Cloudinary or another allowed host). */
export interface PhotoImage {
  kind: "photo";
  src: string;
  width: number;
  height: number;
  alt: string;
}

export type CatalogImage = DemoImage | PhotoImage;

export type CategoryGroup = "clothing" | "accessories" | "jewellery" | "beauty" | "gifts";

export interface Category {
  slug: string;
  group: CategoryGroup;
  name: string;
  description: string;
  image: CatalogImage;
}

export interface Collection {
  slug: string;
  name: string;
  tagline: string;
  image: CatalogImage;
}

export interface Colour {
  name: string;
  hex: string;
}

export interface Variant {
  sku: string;
  size: string | null;
  colour: Colour;
  pricePaise: Paise;
  mrpPaise: Paise;
  stock: number;
}

export type SizeGuideKey = "clothing" | "footwear" | "rings";

export interface Product {
  id: string;
  slug: string;
  name: string;
  categorySlug: string;
  description: string;
  highlights: string[];
  material: string;
  care: string;
  countryOfOrigin: string;
  images: CatalogImage[];
  variants: Variant[];
  sizeGuide: SizeGuideKey | null;
  returnEligible: boolean;
  collections: string[];
  /** Manually curated until real sales data exists. */
  bestsellerPinned: boolean;
  /** Merchandising score used for "Popular" sorting until real sales data exists. */
  popularity: number;
  /** ISO date the product went live. */
  publishedAt: string;
  isDemo: boolean;
}

export type Badge = "bestseller" | "new" | "sold-out" | "sale";

/** Lightweight shape sent to product cards. */
export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  images: CatalogImage[];
  pricePaise: Paise;
  mrpPaise: Paise;
  /** True when variants have different prices; shows "From". */
  priceVaries: boolean;
  inStock: boolean;
  badges: Badge[];
  /** Variant to add with "Quick add" when the product has exactly one buyable variant. */
  quickAddSku: string | null;
  isDemo: boolean;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  text: string;
  verifiedPurchase: boolean;
  product?: { name: string; slug: string; image: CatalogImage };
}
