import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Public pages only; /admin, /api and /thanks are deliberately absent. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
