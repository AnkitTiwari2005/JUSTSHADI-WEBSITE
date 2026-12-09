import type { MetadataRoute } from "next";
import { BRAND_INFO } from "@justshadi/shared";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/studio/", "/app/"],
      },
    ],
    sitemap: `${BRAND_INFO.siteUrl}/sitemap.xml`,
  };
}
