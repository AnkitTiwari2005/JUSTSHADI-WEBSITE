import type { MetadataRoute } from "next";
import { BRAND_INFO, CONCIERGE_SERVICES, MATRIMONY_DIRECTORIES } from "@justshadi/shared";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const base = BRAND_INFO.siteUrl;

  const corePaths = [
    "",
    "/search",
    "/app/swipe",
    "/kundli-matching",
    "/free-kundli",
    "/manglik-dosha",
    "/pandit-ji",
    "/biodata-maker",
    "/compatibility-quiz",
    "/wedding-budget",
    "/membership",
    "/elite",
    "/services",
    "/about",
    "/how-it-works",
    "/safety",
    "/faq",
    "/success-stories",
    "/blog",
    "/careers",
    "/contact",
    "/legal",
    "/privacy",
    "/terms",
    "/refunds",
    "/cookies",
  ];

  return [
    ...corePaths.map((p) => ({ url: `${base}${p}`, lastModified: now })),
    ...CONCIERGE_SERVICES.map((s) => ({ url: `${base}/services/${s.slug}`, lastModified: now })),
    ...MATRIMONY_DIRECTORIES.filter((d) => !d.canonicalPath).map((d) => ({
      url: `${base}${d.path}`,
      lastModified: now,
    })),
  ];
}
