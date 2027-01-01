import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { cmsBlogPosts } from "@justshadi/db";
import { BRAND_INFO, MATRIMONY_DIRECTORIES } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { safeRoute } from "@/lib/api-safe";

const CACHE_HEADERS = { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } as const;

async function handleGET(req: Request) {
  if (!checkRateLimit(`public-cms:${getClientIp(req)}`, 120, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many requests." }, { status: 429 });
  }

  const sp = new URL(req.url).searchParams;
  const postSlug = (sp.get("slug") ?? "").trim().slice(0, 120);

  if (postSlug) {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Article unavailable." }, { status: 404 });
    }
    const db = getDb();
    const [post] = await db
      .select({
        id: cmsBlogPosts.id,
        slug: cmsBlogPosts.slug,
        title: cmsBlogPosts.title,
        excerpt: cmsBlogPosts.excerpt,
        bodyMarkdown: cmsBlogPosts.bodyMarkdown,
        publishedAt: cmsBlogPosts.publishedAt,
      })
      .from(cmsBlogPosts)
      .where(and(eq(cmsBlogPosts.slug, postSlug), eq(cmsBlogPosts.isPublished, true)))
      .limit(1);

    if (!post) {
      return NextResponse.json({ ok: false, error: "Article not found." }, { status: 404 });
    }
    return NextResponse.json(
      { ok: true, post: { ...post, publishedAt: post.publishedAt?.toISOString() ?? null } },
      { headers: CACHE_HEADERS }
    );
  }

  const site = await getSiteRuntimeData();

  return NextResponse.json(
    {
      ok: true,
      brand: BRAND_INFO,
      pricingMode: site.pricingMode,
      announcementText: site.announcementText,
      deskConfig: site.deskConfig,
      showcaseMedia: site.deskConfig?.showcaseMedia ?? { type: "image" },
      panditGallery: site.panditGallery,
      verifiedMemberCount: site.verifiedMemberCount,
      plans: site.plans,
      stories: site.stories.map((s) => ({
        id: s.id,
        coupleNames: s.coupleNames,
        cityLabel: s.cityLabel,
        marriedDateLabel: s.marriedDateLabel,
        quote: s.quote,
        photoUrl: s.photoStorageKey,
      })),
      faqs: site.faqs.map((f) => ({ id: f.id, question: f.question, answer: f.answer })),
      services: site.services,
      jobs: site.jobs.map((j) => ({
        id: j.id,
        title: j.title,
        locationType: j.locationType,
        description: j.description,
      })),
      posts: site.posts.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        excerpt: p.excerpt,
        publishedAt: p.publishedAt?.toISOString() ?? null,
      })),
      directories: MATRIMONY_DIRECTORIES.map((d) => ({
        path: d.path,
        group: d.group,
        slug: d.slug,
        isHub: d.isHub,
        label: d.label,
        seoDescription: d.seoDescription,
        filterPatch: d.filterPatch,
      })),
    },
    { headers: CACHE_HEADERS }
  );
}

export const GET = safeRoute(handleGET);
