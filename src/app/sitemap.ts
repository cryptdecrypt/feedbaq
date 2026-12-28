import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";


export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/docs", "/pro", "/tools/review-rating-calculator", "/legal/privacy", "/legal/terms", "/legal/refunds"].map((p) => ({ url: `${SITE}${p}` }));
}
