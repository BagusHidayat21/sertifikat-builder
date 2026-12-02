import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/utils/site-url";

const PUBLIC_PAGES = ["/", "/about", "/faq", "/categories", "/search"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  return PUBLIC_PAGES.map((path) => ({
    url: `${siteUrl}${path === "/" ? "" : path}`,
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.6,
  }));
}
