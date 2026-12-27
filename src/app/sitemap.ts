import type { MetadataRoute } from "next";

const SITE = process.env.APP_URL || "https://feedbaq.my.id";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/docs", "/pro", "/tools/review-rating-calculator", "/legal/privacy", "/legal/terms", "/legal/refunds"].map((p) => ({ url: `${SITE}${p}` }));
}
