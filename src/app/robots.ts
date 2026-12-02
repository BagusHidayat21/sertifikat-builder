import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/utils/site-url";

/**
 * Private areas are disallowed. Certificate pages (/cek, /certificate, /c) carry people's names:
 * they stay crawlable on purpose and send `robots: noindex` in their metadata instead, because a
 * disallowed URL can still be indexed from outside links (the crawler would never see noindex).
 */
export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/auth/",
        "/invite/",
        "/certificates",
        "/data",
        "/profile",
        "/templates",
        "/tenants",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
