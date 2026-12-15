import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { desc, eq } from "drizzle-orm";
import {
  cmsBlogPosts,
  cmsFaqs,
  cmsJobApplications,
  cmsJobs,
  cmsSeoDirectories,
  cmsServices,
  cmsStories,
  platformSettings,
} from "@justshadi/db";
import { getSessionContext, isBillingOrRmRole, isStaffRole, isSuperAdmin, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeLocalImagePath(raw: unknown, fallback: string): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s.startsWith("/images/") && !s.includes("..")) return s.slice(0, 200);
  return fallback;
}

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  const stories = await db.select().from(cmsStories).orderBy(desc(cmsStories.createdAt));
  const posts = await db.select().from(cmsBlogPosts).orderBy(desc(cmsBlogPosts.createdAt));
  const jobs = await db.select().from(cmsJobs).orderBy(cmsJobs.sortOrder);
  const applications = await db.select().from(cmsJobApplications).orderBy(desc(cmsJobApplications.createdAt)).limit(50);
  const faqs = await db.select().from(cmsFaqs).orderBy(cmsFaqs.sortOrder);
  const services = await db.select().from(cmsServices).orderBy(cmsServices.sortOrder);
  const directories = await db.select().from(cmsSeoDirectories).orderBy(cmsSeoDirectories.path).limit(86);

  return NextResponse.json({
    ok: true,
    settings,
    stories,
    posts,
    jobs,
    applications,
    faqs,
    services,
    directories,
  });
}

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  // Publishing goes live on the public site immediately, so it needs an RM or Super Admin (moderators can read the queue only).
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{ entity?: string; payload?: Record<string, unknown> }>(req, 200 * 1024);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const p = body.payload ?? {};
  const db = getDb();

  if (body.entity === "story") {
    if (!p.consentDocumentKey || String(p.consentDocumentKey).trim().length < 3) {
      return NextResponse.json(
        { ok: false, error: "Written couple consent reference is mandatory before publishing a Success Story." },
        { status: 422 }
      );
    }
    const coupleNames = String(p.coupleNames ?? "").trim().slice(0, 120);
    const quote = String(p.quote ?? "").trim().slice(0, 1200);
    if (!coupleNames || !quote) {
      return NextResponse.json({ ok: false, error: "Couple names and quote are required." }, { status: 422 });
    }
    await db.insert(cmsStories).values({
      coupleNames,
      cityLabel: String(p.cityLabel ?? "Delhi NCR").trim().slice(0, 80),
      marriedDateLabel: String(p.marriedDateLabel ?? "Married 2026").trim().slice(0, 40),
      quote,
      photoStorageKey: sanitizeLocalImagePath(p.photoStorageKey, "/images/hero-story-couple.webp"),
      consentDocumentKey: String(p.consentDocumentKey).trim().slice(0, 120),
      isFeatured: true,
      isPublished: true,
    });
    await writeAuditLog(ctx.user.id, "CMS_STORY_ADDED", "cms_stories");
    revalidateTag("site-runtime");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "blog") {
    const title = String(p.title ?? "").trim();
    if (title.length < 4) {
      return NextResponse.json({ ok: false, error: "Enter a blog post title." }, { status: 422 });
    }
    const slug =
      String(p.slug ?? title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 110) || `post-${Date.now()}`;
    const [existingSlug] = await db.select({ id: cmsBlogPosts.id }).from(cmsBlogPosts).where(eq(cmsBlogPosts.slug, slug)).limit(1);
    if (existingSlug) {
      return NextResponse.json({ ok: false, error: `A blog post with slug "${slug}" already exists.` }, { status: 409 });
    }
    await db.insert(cmsBlogPosts).values({
      slug,
      title: title.slice(0, 180),
      excerpt: String(p.excerpt ?? "").trim().slice(0, 400),
      bodyMarkdown: String(p.bodyMarkdown ?? "").trim(),
      seoTitle: title.slice(0, 80),
      seoDescription: String(p.excerpt ?? "").trim().slice(0, 180),
      isPublished: true,
      publishedAt: new Date(),
    });
    await writeAuditLog(ctx.user.id, "CMS_BLOG_PUBLISHED", "cms_blog_posts", slug);
    revalidateTag("site-runtime");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "job") {
    const title = String(p.title ?? "").trim();
    if (!title) return NextResponse.json({ ok: false, error: "Job title is required." }, { status: 422 });
    const sortOrder = Number(p.sortOrder ?? 10);
    await db.insert(cmsJobs).values({
      sortOrder: Number.isFinite(sortOrder) ? Math.max(0, Math.min(999, Math.round(sortOrder))) : 10,
      title: title.slice(0, 120),
      locationType: String(p.locationType ?? "New Delhi · Full-time").trim().slice(0, 80),
      description: String(p.description ?? "").trim().slice(0, 4000),
      isActive: true,
    });
    await writeAuditLog(ctx.user.id, "CMS_JOB_ADDED", "cms_jobs");
    revalidateTag("site-runtime");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "faq") {
    const q = String(p.question ?? "").trim();
    const a = String(p.answer ?? "").trim();
    if (!q || !a) return NextResponse.json({ ok: false, error: "FAQ question and answer are required." }, { status: 422 });
    const sortOrder = Number(p.sortOrder ?? 20);
    await db.insert(cmsFaqs).values({
      sortOrder: Number.isFinite(sortOrder) ? Math.max(0, Math.min(999, Math.round(sortOrder))) : 20,
      question: q.slice(0, 240),
      answer: a.slice(0, 4000),
      isPublished: true,
    });
    await writeAuditLog(ctx.user.id, "CMS_FAQ_ADDED", "cms_faqs");
    revalidateTag("site-runtime");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "service") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may edit Concierge Service catalog." }, { status: 403 });
    }
    const slug = String(p.slug ?? "").trim();
    if (!slug) return NextResponse.json({ ok: false, error: "Service slug is required." }, { status: 422 });
    const priceInr = typeof p.priceInr === "number" && Number.isFinite(p.priceInr) ? Math.max(0, Math.round(p.priceInr)) : null;
    await db
      .update(cmsServices)
      .set({
        priceLabel: String(p.priceLabel ?? "Custom").trim().slice(0, 60),
        priceInr,
        tagline: String(p.tagline ?? "").trim().slice(0, 1000),
        updatedAt: new Date(),
      })
      .where(eq(cmsServices.slug, slug));
    await writeAuditLog(ctx.user.id, "CMS_SERVICE_UPDATED", "cms_services", slug);
    revalidateTag("site-runtime");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "seo_directory") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may edit directory SEO metadata." }, { status: 403 });
    }
    const path = String(p.path ?? "").trim();
    if (!path.startsWith("/matrimony")) {
      return NextResponse.json({ ok: false, error: "Invalid directory path." }, { status: 422 });
    }
    await db
      .update(cmsSeoDirectories)
      .set({
        seoTitle: String(p.seoTitle ?? "").trim().slice(0, 80),
        seoDescription: String(p.seoDescription ?? "").trim().slice(0, 180),
        updatedAt: new Date(),
      })
      .where(eq(cmsSeoDirectories.path, path));
    await writeAuditLog(ctx.user.id, "CMS_SEO_META_UPDATED", "cms_seo_directories", path);
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "site_seo") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may edit global site SEO." }, { status: 403 });
    }
    await db
      .update(platformSettings)
      .set({
        siteSeoTitle: String(p.siteSeoTitle ?? "").trim().slice(0, 120),
        siteSeoDescription: String(p.siteSeoDescription ?? "").trim().slice(0, 240),
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, 1));
    await writeAuditLog(ctx.user.id, "CMS_SITE_SEO_UPDATED", "platform_settings", "1");
    revalidateTag("site-runtime");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "pandit_gallery") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may edit Pandit Ji Desk gallery." }, { status: 403 });
    }
    const rawGallery = Array.isArray(p.gallery) ? p.gallery : [];
    const cleaned = rawGallery
      .slice(0, 12)
      .map((item) => {
        const g = (item ?? {}) as { title?: unknown; imageUrl?: unknown; caption?: unknown };
        return {
          title: String(g.title ?? "Pandit Desk").trim().slice(0, 80),
          imageUrl: sanitizeLocalImagePath(g.imageUrl, "/images/vedic-kundli-brass.webp"),
          caption: String(g.caption ?? "").trim().slice(0, 200),
        };
      })
      .filter((g) => g.title.length > 0);
    await db
      .update(platformSettings)
      .set({ panditGallery: cleaned, updatedAt: new Date() })
      .where(eq(platformSettings.id, 1));
    await writeAuditLog(ctx.user.id, "CMS_PANDIT_GALLERY_UPDATED", "platform_settings", "1");
    revalidateTag("site-runtime");
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Unsupported CMS entity." }, { status: 400 });
}

export async function DELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Only Super Admin may delete CMS records." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity");
  const id = searchParams.get("id");
  if (!entity || !id || !UUID_RE.test(id)) {
    return NextResponse.json({ ok: false, error: "Valid entity & id required." }, { status: 400 });
  }

  const db = getDb();
  if (entity === "story") await db.delete(cmsStories).where(eq(cmsStories.id, id));
  else if (entity === "blog") await db.delete(cmsBlogPosts).where(eq(cmsBlogPosts.id, id));
  else if (entity === "job") await db.delete(cmsJobs).where(eq(cmsJobs.id, id));
  else if (entity === "faq") await db.delete(cmsFaqs).where(eq(cmsFaqs.id, id));
  else return NextResponse.json({ ok: false, error: "Unsupported CMS delete entity." }, { status: 400 });

  await writeAuditLog(ctx.user.id, `CMS_DELETE_${entity.toUpperCase()}`, `cms_${entity}`, id);
  revalidateTag("site-runtime");
  return NextResponse.json({ ok: true });
}
