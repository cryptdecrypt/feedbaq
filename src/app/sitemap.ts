import type { MetadataRoute } from "next";

const SITE = process.env.APP_URL || "https://feedbaq.my.id";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/pro", "/benchmark", "/legal/privacy", "/legal/terms", "/legal/refunds"].map((p) => ({ url: `${SITE}${p}` }));
}
