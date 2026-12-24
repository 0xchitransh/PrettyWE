import type { Category, CatalogImage, Motif, Palette, SizeGuideKey } from "@/lib/catalog-types";
const photo = (src: string, alt: string): CatalogImage => ({ kind: "photo", src, width: 1000, height: 1250, alt });

/** Static catalogue presentation config (not stored in the database). */

const demo = (motif: Motif, palette: Palette, alt: string): CatalogImage => ({ kind: "demo", motif, palette, alt });

export const groupInfo: Record<Category["group"], { name: string; description: string; image: CatalogImage }> = {
  clothing: { name: "Clothing", description: "Dresses, tops and co-ords for every plan.", image: demo("dress", "blush", "Illustration of a blush midi dress") },
  accessories: { name: "Accessories", description: "Bags, hair pieces, shoes and finishing touches.", image: photo("/brand/cat-premium.jpg", "A satchel with a satin bow, scrunchies and a watch on plum velvet") },
  jewellery: { name: "Jewellery", description: "Everyday sparkle and little statement pieces.", image: photo("/brand/cat-jewellery.jpg", "A jewellery set and gold watch in a blush gift box") },
  beauty: { name: "Beauty", description: "Small beauty and lifestyle favourites.", image: demo("lipstick", "cherry", "Illustration of a lipstick") },
  gifts: { name: "Gifts", description: "Curated sets for birthdays and just-because days.", image: photo("/brand/cat-gifts.jpg", "A gift hamper of claw clips, scrunchies and love cards") },
};

export const sizeGuides: Record<SizeGuideKey, { title: string; unit: string; note: string; columns: string[]; rows: string[][] }> = {
  clothing: {
    title: "Clothing size guide",
    unit: "inches",
    note: "Measure around the fullest part of your bust and hips, and the narrowest part of your waist. If you are between sizes, choose the larger size.",
    columns: ["Size", "Bust", "Waist", "Hip"],
    rows: [
      ["XS", "31–32", "24–25", "34–35"],
      ["S", "33–34", "26–27", "36–37"],
      ["M", "35–36", "28–29", "38–39"],
      ["L", "37–39", "30–32", "40–42"],
      ["XL", "40–42", "33–35", "43–45"],
    ],
  },
  footwear: {
    title: "Footwear size guide",
    unit: "cm",
    note: "Stand on paper, mark your heel and longest toe, and measure the distance. Choose the size whose foot length matches or is slightly longer.",
    columns: ["UK size", "EU size", "Foot length"],
    rows: [
      ["UK 3", "36", "22.5"],
      ["UK 4", "37", "23.3"],
      ["UK 5", "38", "24.0"],
      ["UK 6", "39", "24.8"],
      ["UK 7", "40", "25.6"],
    ],
  },
  rings: {
    title: "Ring size guide",
    unit: "mm",
    note: "Measure the inside diameter of a ring that fits you well.",
    columns: ["Size (US)", "Inner diameter"],
    rows: [
      ["6", "16.5"],
      ["7", "17.3"],
      ["8", "18.1"],
    ],
  },
};
