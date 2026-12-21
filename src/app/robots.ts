import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/cart", "/checkout", "/account", "/wishlist", "/search"] }],
    sitemap: new URL("/sitemap.xml", site.url).toString(),
  };
}
