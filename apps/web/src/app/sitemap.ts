import type { MetadataRoute } from "next";
import { BRAND_INFO, CONCIERGE_SERVICES, MATRIMONY_DIRECTORIES } from "@justshadi/shared";
import { getSiteRuntimeData } from "@/lib/profile-service";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const base = BRAND_INFO.siteUrl;

  const corePaths: Array<{ path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }> = [
    { path: "", priority: 1.0, changeFrequency: "daily" },
    { path: "/search", priority: 0.9, changeFrequency: "daily" },
    { path: "/matrimony", priority: 0.9, changeFrequency: "weekly" },
    { path: "/membership", priority: 0.9, changeFrequency: "weekly" },
    { path: "/services", priority: 0.85, changeFrequency: "weekly" },
    { path: "/tools", priority: 0.9, changeFrequency: "weekly" },
    { path: "/kundli-matching", priority: 0.9, changeFrequency: "monthly" },
    { path: "/free-kundli", priority: 0.85, changeFrequency: "monthly" },
    { path: "/manglik-dosha", priority: 0.85, changeFrequency: "monthly" },
    { path: "/biodata-maker", priority: 0.85, changeFrequency: "monthly" },
    { path: "/compatibility-quiz", priority: 0.8, changeFrequency: "monthly" },
    { path: "/wedding-budget", priority: 0.8, changeFrequency: "monthly" },
    { path: "/pandit-ji", priority: 0.8, changeFrequency: "monthly" },
    { path: "/elite", priority: 0.85, changeFrequency: "monthly" },
    { path: "/about", priority: 0.7, changeFrequency: "monthly" },
    { path: "/safety", priority: 0.75, changeFrequency: "monthly" },
    { path: "/how-it-works", priority: 0.75, changeFrequency: "monthly" },
    { path: "/success-stories", priority: 0.75, changeFrequency: "weekly" },
    { path: "/blog", priority: 0.8, changeFrequency: "weekly" },
    { path: "/faq", priority: 0.75, changeFrequency: "monthly" },
    { path: "/careers", priority: 0.6, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.7, changeFrequency: "monthly" },
    { path: "/privacy", priority: 0.5, changeFrequency: "monthly" },
    { path: "/terms", priority: 0.5, changeFrequency: "monthly" },
    { path: "/refunds", priority: 0.5, changeFrequency: "monthly" },
    { path: "/legal", priority: 0.5, changeFrequency: "monthly" },
    { path: "/cookies", priority: 0.4, changeFrequency: "monthly" },
  ];

  const site = await getSiteRuntimeData().catch(() => null);
  const dynamicPosts = (site?.posts ?? []).map((p) => ({
    url: `${base}/blog/${p.slug}`,
    lastModified: p.publishedAt ? new Date(p.publishedAt) : now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [
    ...corePaths.map((item) => ({
      url: `${base}${item.path}`,
      lastModified: now,
      changeFrequency: item.changeFrequency,
      priority: item.priority,
    })),
    ...CONCIERGE_SERVICES.map((s) => ({
      url: `${base}/services/${s.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.75,
    })),
    ...MATRIMONY_DIRECTORIES.filter((d) => !d.canonicalPath && d.path !== "/matrimony").map((d) => ({
      url: `${base}${d.path}`,
      lastModified: now,
      changeFrequency: d.isHub ? ("weekly" as const) : ("weekly" as const),
      priority: d.isHub ? 0.8 : 0.75,
    })),
    ...dynamicPosts,
  ];
}
