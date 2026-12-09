import { NextResponse } from "next/server";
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
import { getSessionContext, isStaffRole, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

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
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = (await req.json()) as { entity?: string; payload?: Record<string, unknown> };
  const p = body.payload ?? {};
  const db = getDb();

  if (body.entity === "story") {
    if (!p.consentDocumentKey || String(p.consentDocumentKey).trim().length < 3) {
      return NextResponse.json(
        { ok: false, error: "Written couple consent reference is mandatory before publishing a Success Story." },
        { status: 422 }
      );
    }
    await db.insert(cmsStories).values({
      coupleNames: String(p.coupleNames ?? "").slice(0, 120),
      cityLabel: String(p.cityLabel ?? "Delhi NCR").slice(0, 80),
      marriedDateLabel: String(p.marriedDateLabel ?? "Married 2026").slice(0, 40),
      quote: String(p.quote ?? ""),
      photoStorageKey: String(p.photoStorageKey || "/images/hero-story-couple.jpg"),
      consentDocumentKey: String(p.consentDocumentKey),
      isFeatured: true,
      isPublished: true,
    });
    await writeAuditLog(ctx.user.id, "CMS_STORY_ADDED", "cms_stories");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "blog") {
    const title = String(p.title ?? "").trim();
    const slug =
      String(p.slug ?? title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `post-${Date.now()}`;
    await db.insert(cmsBlogPosts).values({
      slug,
      title: title.slice(0, 180),
      excerpt: String(p.excerpt ?? "").slice(0, 400),
      bodyMarkdown: String(p.bodyMarkdown ?? ""),
      seoTitle: title.slice(0, 80),
      seoDescription: String(p.excerpt ?? "").slice(0, 180),
      isPublished: true,
      publishedAt: new Date(),
    });
    await writeAuditLog(ctx.user.id, "CMS_BLOG_PUBLISHED", "cms_blog_posts", slug);
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "job") {
    await db.insert(cmsJobs).values({
      sortOrder: Number(p.sortOrder ?? 10),
      title: String(p.title ?? "").slice(0, 120),
      locationType: String(p.locationType ?? "New Delhi · Full-time").slice(0, 80),
      description: String(p.description ?? ""),
      isActive: true,
    });
    await writeAuditLog(ctx.user.id, "CMS_JOB_ADDED", "cms_jobs");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "faq") {
    await db.insert(cmsFaqs).values({
      sortOrder: Number(p.sortOrder ?? 20),
      question: String(p.question ?? "").slice(0, 240),
      answer: String(p.answer ?? ""),
      isPublished: true,
    });
    await writeAuditLog(ctx.user.id, "CMS_FAQ_ADDED", "cms_faqs");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "service") {
    const slug = String(p.slug ?? "");
    await db
      .update(cmsServices)
      .set({
        priceLabel: String(p.priceLabel ?? "Custom"),
        priceInr: typeof p.priceInr === "number" ? p.priceInr : null,
        tagline: String(p.tagline ?? ""),
        updatedAt: new Date(),
      })
      .where(eq(cmsServices.slug, slug));
    await writeAuditLog(ctx.user.id, "CMS_SERVICE_UPDATED", "cms_services", slug);
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "seo_directory") {
    const path = String(p.path ?? "");
    await db
      .update(cmsSeoDirectories)
      .set({
        seoTitle: String(p.seoTitle ?? "").slice(0, 80),
        seoDescription: String(p.seoDescription ?? "").slice(0, 180),
        updatedAt: new Date(),
      })
      .where(eq(cmsSeoDirectories.path, path));
    await writeAuditLog(ctx.user.id, "CMS_SEO_META_UPDATED", "cms_seo_directories", path);
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "site_seo") {
    await db
      .update(platformSettings)
      .set({
        siteSeoTitle: String(p.siteSeoTitle ?? "").slice(0, 120),
        siteSeoDescription: String(p.siteSeoDescription ?? "").slice(0, 240),
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, 1));
    await writeAuditLog(ctx.user.id, "CMS_SITE_SEO_UPDATED", "platform_settings", "1");
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Unsupported CMS entity." }, { status: 400 });
}

export async function DELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity");
  const id = searchParams.get("id");
  if (!entity || !id) return NextResponse.json({ ok: false, error: "entity & id required." }, { status: 400 });

  const db = getDb();
  if (entity === "story") await db.delete(cmsStories).where(eq(cmsStories.id, id));
  else if (entity === "blog") await db.delete(cmsBlogPosts).where(eq(cmsBlogPosts.id, id));
  else if (entity === "job") await db.delete(cmsJobs).where(eq(cmsJobs.id, id));
  else if (entity === "faq") await db.delete(cmsFaqs).where(eq(cmsFaqs.id, id));

  await writeAuditLog(ctx.user.id, `CMS_DELETE_${entity.toUpperCase()}`, `cms_${entity}`, id);
  return NextResponse.json({ ok: true });
}
