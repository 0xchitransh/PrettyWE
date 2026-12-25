import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.name,
    description: site.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#F8F1EA",
    theme_color: "#762D43",
    icons: [
      { src: "/brand/logo/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/logo/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/logo/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
