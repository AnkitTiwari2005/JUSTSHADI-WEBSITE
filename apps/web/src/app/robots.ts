import type { MetadataRoute } from "next";
import { BRAND_INFO } from "@justshadi/shared";

const PRIVATE_DISALLOW = [
  "/api/",
  "/studio/",
  "/admin/",
  "/app/settings",
  "/app/chat",
  "/app/family",
  "/app/interests",
  "/app/upgrade",
  "/app/dashboard",
  "/login",
  "/register",
  "/forgot-password",
  "/activate",
];

const PUBLIC_ALLOW = [
  "/",
  "/search",
  "/matrimony/",
  "/membership",
  "/services/",
  "/kundli-matching",
  "/free-kundli",
  "/manglik-dosha",
  "/biodata-maker",
  "/compatibility-quiz",
  "/wedding-budget",
  "/pandit-ji",
  "/elite",
  "/blog",
  "/faq",
  "/privacy",
  "/terms",
  "/refunds",
  "/legal",
  "/llms.txt",
  "/llms-full.txt",
  "/openapi.json",
];

export default function robots(): MetadataRoute.Robots {
  const aiCrawlers = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-Web",
    "PerplexityBot",
    "Google-Extended",
    "Applebot-Extended",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/app/swipe", "/llms.txt", "/llms-full.txt", "/openapi.json"],
        disallow: PRIVATE_DISALLOW,
      },
      ...aiCrawlers.map((userAgent) => ({
        userAgent,
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      })),
    ],
    sitemap: `${BRAND_INFO.siteUrl}/sitemap.xml`,
    host: BRAND_INFO.siteUrl,
  };
}
