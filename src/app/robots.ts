import type { MetadataRoute } from "next";

const SITE = process.env.APP_URL || "https://feedbaq.my.id";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/pro", "/tools/", "/legal/"], disallow: ["/api/", "/inbox", "/connectors", "/sources", "/topics", "/rules", "/team", "/billing", "/settings", "/report-bug", "/ops", "/integrations", "/import", "/login", "/signup", "/forgot", "/reset", "/verify"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
