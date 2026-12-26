import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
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
  type DeskConfig,
} from "@justshadi/db";
import { getSessionContext, isBillingOrRmRole, isStaffRole, isSuperAdmin, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";

const SITE_EDITORIAL_IMAGES = [
  "/images/hero-mandap.webp",
  "/images/hero-story-couple.webp",
  "/images/story-haveli-couple.webp",
  "/images/story-sumit-aditi.webp",
  "/images/concierge-family.webp",
  "/images/vedic-kundli-brass.webp",
  "/images/pandit-2.webp",
  "/images/pandit-3.webp",
  "/images/pandit-4.webp",
  "/images/pandit-6.webp",
  "/images/hero-tradition-jain.webp",
  "/images/hero-tradition-maratha.webp",
  "/images/hero-tradition-sikh.webp",
  "/images/hero-tradition-south.webp",
] as const;

function sanitizeLocalImagePath(raw: unknown, fallback: string): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s.startsWith("/images/") && !s.includes("..")) return s.slice(0, 200);
  return fallback;
}

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const [[settings], stories, posts, jobs, applications, faqs, services, directories] = await Promise.all([
    db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
    db.select().from(cmsStories).orderBy(desc(cmsStories.createdAt)),
    db.select().from(cmsBlogPosts).orderBy(desc(cmsBlogPosts.createdAt)),
    db.select().from(cmsJobs).orderBy(cmsJobs.sortOrder),
    db.select().from(cmsJobApplications).orderBy(desc(cmsJobApplications.createdAt)).limit(50),
    db.select().from(cmsFaqs).orderBy(cmsFaqs.sortOrder),
    db.select().from(cmsServices).orderBy(cmsServices.sortOrder),
    db.select().from(cmsSeoDirectories).orderBy(cmsSeoDirectories.path).limit(100),
  ]);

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
    siteImages: SITE_EDITORIAL_IMAGES,
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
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
      isFeatured: p.isFeatured !== false,
      isPublished: true,
    });
    await writeAuditLogStrict(ctx.user.id, "CMS_STORY_ADDED", "cms_stories");
    revalidateTag("site-runtime");
    revalidatePath("/success-stories");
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
    const bodyText = String(p.bodyMarkdown ?? p.body ?? "").trim();
    if (p.isPublished !== false && (bodyText.length < 20 || String(p.excerpt ?? "").trim().length < 10)) {
      return NextResponse.json(
        { ok: false, error: "A published article needs an excerpt (10+ characters) and a body (20+ characters). Save it as a draft otherwise." },
        { status: 422 }
      );
    }
    await db.insert(cmsBlogPosts).values({
      slug,
      title: title.slice(0, 180),
      excerpt: String(p.excerpt ?? "").trim().slice(0, 400),
      bodyMarkdown: bodyText,
      seoTitle: String(p.seoTitle ?? title).trim().slice(0, 80),
      seoDescription: String(p.seoDescription ?? p.excerpt ?? "").trim().slice(0, 180),
      isPublished: p.isPublished !== false,
      publishedAt: new Date(),
    });
    await writeAuditLogStrict(ctx.user.id, "CMS_BLOG_PUBLISHED", "cms_blog_posts", slug);
    revalidateTag("site-runtime");
    revalidatePath("/blog");
    revalidatePath(`/blog/${slug}`);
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
    await writeAuditLogStrict(ctx.user.id, "CMS_JOB_ADDED", "cms_jobs");
    revalidateTag("site-runtime");
    revalidatePath("/careers");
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
    await writeAuditLogStrict(ctx.user.id, "CMS_FAQ_ADDED", "cms_faqs");
    revalidateTag("site-runtime");
    revalidatePath("/faq");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "service") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may edit Concierge Service catalog." }, { status: 403 });
    }
    const slug = String(p.slug ?? "").trim();
    if (!slug) return NextResponse.json({ ok: false, error: "Service slug is required." }, { status: 422 });
    const priceInr = typeof p.priceInr === "number" && Number.isFinite(p.priceInr) ? Math.max(0, Math.round(p.priceInr)) : null;
    const [svc] = await db
      .update(cmsServices)
      .set({
        priceLabel: String(p.priceLabel ?? "Custom").trim().slice(0, 60),
        priceInr,
        tagline: String(p.tagline ?? "").trim().slice(0, 1000),
        updatedAt: new Date(),
      })
      .where(eq(cmsServices.slug, slug))
      .returning({ slug: cmsServices.slug });
    if (!svc) return NextResponse.json({ ok: false, error: `No service with slug "${slug}".` }, { status: 404 });
    await writeAuditLogStrict(ctx.user.id, "CMS_SERVICE_UPDATED", "cms_services", slug);
    revalidateTag("site-runtime");
    revalidatePath("/services");
    revalidatePath(`/services/${slug}`);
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
    const seoTitle = String(p.seoTitle ?? "").trim().slice(0, 80);
    const seoDescription = String(p.seoDescription ?? "").trim().slice(0, 180);
    if (!seoTitle || !seoDescription) {
      return NextResponse.json({ ok: false, error: "A page title and description are both required." }, { status: 422 });
    }
    const [dir] = await db
      .update(cmsSeoDirectories)
      .set({
        seoTitle,
        seoDescription,
        ...(typeof p.introBody === "string" ? { introBody: p.introBody.trim().slice(0, 1500) || null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(cmsSeoDirectories.path, path))
      .returning({ path: cmsSeoDirectories.path });
    if (!dir) return NextResponse.json({ ok: false, error: "That directory page does not exist." }, { status: 404 });
    await writeAuditLogStrict(ctx.user.id, "CMS_SEO_META_UPDATED", "cms_seo_directories", path);
    revalidateTag("site-runtime");
    revalidatePath(path);
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "site_seo") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may edit global site SEO." }, { status: 403 });
    }
    const siteSeoTitle = String(p.siteSeoTitle ?? "").trim().slice(0, 120);
    const siteSeoDescription = String(p.siteSeoDescription ?? "").trim().slice(0, 240);
    if (siteSeoTitle.length < 10 || siteSeoDescription.length < 30) {
      return NextResponse.json(
        { ok: false, error: "The site title needs 10+ characters and the description 30+ so search results never go blank." },
        { status: 422 }
      );
    }
    await db
      .update(platformSettings)
      .set({
        siteSeoTitle,
        siteSeoDescription,
        ...(typeof p.announcementText === "string" && p.announcementText.trim()
          ? { announcementText: p.announcementText.trim().slice(0, 180) }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, 1));
    await writeAuditLogStrict(ctx.user.id, "CMS_SITE_SEO_UPDATED", "platform_settings", "1");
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
    await writeAuditLogStrict(ctx.user.id, "CMS_PANDIT_GALLERY_UPDATED", "platform_settings", "1");
    revalidateTag("site-runtime");
    revalidatePath("/pandit-ji");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "desk_config") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may update Desk & Kundli settings." }, { status: 403 });
    }
    const [cur] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
    const prev = (cur?.deskConfig ?? {}) as DeskConfig;

    const gaRaw = typeof p.ga4MeasurementId === "string" ? p.ga4MeasurementId.trim() : undefined;
    if (gaRaw && !/^G-[A-Z0-9]{6,16}$/i.test(gaRaw)) {
      return NextResponse.json({ ok: false, error: "GA4 ID must match G-XXXXXXXXXX format." }, { status: 422 });
    }
    const ayanamsa =
      p.ayanamsa === "lahiri" || p.ayanamsa === "raman" || p.ayanamsa === "kp" ? p.ayanamsa : prev.ayanamsa ?? "lahiri";
    const guna =
      typeof p.acceptableGunaThreshold === "number" && Number.isFinite(p.acceptableGunaThreshold)
        ? Math.max(12, Math.min(24, Math.round(p.acceptableGunaThreshold)))
        : prev.acceptableGunaThreshold;
    const tokenInr =
      typeof p.priorityTokenInr === "number" && Number.isFinite(p.priorityTokenInr)
        ? Math.max(51, Math.min(5000, Math.round(p.priorityTokenInr)))
        : prev.priorityTokenInr;
    const consultMinutes =
      typeof p.consultMinutes === "number" && Number.isFinite(p.consultMinutes)
        ? Math.max(10, Math.min(90, Math.round(p.consultMinutes)))
        : prev.consultMinutes;

    const nextConfig: DeskConfig = {
      ...prev,
      ...(typeof p.announcementLink === "string" && p.announcementLink.startsWith("/")
        ? { announcementLink: p.announcementLink.slice(0, 120) }
        : {}),
      ...(typeof p.supportPhone === "string" ? { supportPhone: p.supportPhone.trim().slice(0, 40) } : {}),
      ...(typeof p.whatsappDisplay === "string" ? { whatsappDisplay: p.whatsappDisplay.trim().slice(0, 40) } : {}),
      ...(typeof p.deskHours === "string" ? { deskHours: p.deskHours.trim().slice(0, 80) } : {}),
      ...(gaRaw !== undefined ? { ga4MeasurementId: gaRaw.toUpperCase() } : {}),
      ...(typeof p.gscVerification === "string" ? { gscVerification: p.gscVerification.trim().slice(0, 120) } : {}),
      ayanamsa,
      ...(guna !== undefined ? { acceptableGunaThreshold: guna } : {}),
      ...(tokenInr !== undefined ? { priorityTokenInr: tokenInr } : {}),
      ...(consultMinutes !== undefined ? { consultMinutes } : {}),
      ...(typeof p.kundliGateEnabled === "boolean" ? { kundliGateEnabled: p.kundliGateEnabled } : {}),
    };

    await db
      .update(platformSettings)
      .set({
        deskConfig: nextConfig,
        ...(typeof p.announcementText === "string" && p.announcementText.trim()
          ? { announcementText: p.announcementText.trim().slice(0, 180) }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, 1));
    await writeAuditLogStrict(ctx.user.id, "CMS_DESK_CONFIG_UPDATED", "platform_settings", "1");
    revalidateTag("site-runtime");
    return NextResponse.json({ ok: true, deskConfig: nextConfig });
  }

  return NextResponse.json({ ok: false, error: "Unsupported CMS entity." }, { status: 400 });
}

async function handlePATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{ entity?: string; id?: string; payload?: Record<string, unknown> }>(req, 200 * 1024);
  if (!body?.entity || !body.id || !isUuid(body.id)) {
    return NextResponse.json({ ok: false, error: "Valid entity and UUID id required." }, { status: 400 });
  }
  const p = body.payload ?? {};
  const db = getDb();

  if (body.entity === "blog") {
    const [existing] = await db.select().from(cmsBlogPosts).where(eq(cmsBlogPosts.id, body.id)).limit(1);
    if (!existing) return NextResponse.json({ ok: false, error: "Article not found." }, { status: 404 });
    const nextBody = typeof p.bodyMarkdown === "string" ? p.bodyMarkdown.trim() : existing.bodyMarkdown;
    const nextPublished = typeof p.isPublished === "boolean" ? p.isPublished : existing.isPublished;
    if (nextPublished && nextBody.trim().length < 20) {
      return NextResponse.json({ ok: false, error: "A published article needs a body of at least 20 characters." }, { status: 422 });
    }
    await db
      .update(cmsBlogPosts)
      .set({
        ...(typeof p.title === "string" && p.title.trim() ? { title: p.title.trim().slice(0, 180) } : {}),
        ...(typeof p.excerpt === "string" ? { excerpt: p.excerpt.trim().slice(0, 400) } : {}),
        ...(typeof p.bodyMarkdown === "string" ? { bodyMarkdown: p.bodyMarkdown.trim() } : {}),
        ...(typeof p.seoTitle === "string" ? { seoTitle: p.seoTitle.trim().slice(0, 80) } : {}),
        ...(typeof p.seoDescription === "string" ? { seoDescription: p.seoDescription.trim().slice(0, 180) } : {}),
        ...(typeof p.isPublished === "boolean" ? { isPublished: p.isPublished } : {}),
      })
      .where(eq(cmsBlogPosts.id, body.id));
    await writeAuditLogStrict(ctx.user.id, "CMS_BLOG_UPDATED", "cms_blog_posts", existing.slug);
    revalidateTag("site-runtime");
    revalidatePath("/blog");
    revalidatePath(`/blog/${existing.slug}`);
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "story") {
    const [row] = await db
      .update(cmsStories)
      .set({
        ...(typeof p.coupleNames === "string" && p.coupleNames.trim() ? { coupleNames: p.coupleNames.trim().slice(0, 120) } : {}),
        ...(typeof p.cityLabel === "string" && p.cityLabel.trim() ? { cityLabel: p.cityLabel.trim().slice(0, 80) } : {}),
        ...(typeof p.marriedDateLabel === "string" && p.marriedDateLabel.trim() ? { marriedDateLabel: p.marriedDateLabel.trim().slice(0, 40) } : {}),
        ...(typeof p.isFeatured === "boolean" ? { isFeatured: p.isFeatured } : {}),
        ...(typeof p.isPublished === "boolean" ? { isPublished: p.isPublished } : {}),
        ...(typeof p.quote === "string" && p.quote.trim() ? { quote: p.quote.trim().slice(0, 1200) } : {}),
        ...(typeof p.photoStorageKey === "string" ? { photoStorageKey: sanitizeLocalImagePath(p.photoStorageKey, "/images/hero-story-couple.webp") } : {}),
      })
      .where(eq(cmsStories.id, body.id))
      .returning({ id: cmsStories.id });
    if (!row) return NextResponse.json({ ok: false, error: "That story no longer exists. Refresh the list." }, { status: 404 });
    await writeAuditLogStrict(ctx.user.id, "CMS_STORY_UPDATED", "cms_stories", body.id);
    revalidateTag("site-runtime");
    revalidatePath("/success-stories");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "faq") {
    const [row] = await db
      .update(cmsFaqs)
      .set({
        ...(typeof p.question === "string" && p.question.trim() ? { question: p.question.trim().slice(0, 240) } : {}),
        ...(typeof p.answer === "string" && p.answer.trim() ? { answer: p.answer.trim().slice(0, 4000) } : {}),
        ...(typeof p.isPublished === "boolean" ? { isPublished: p.isPublished } : {}),
      })
      .where(eq(cmsFaqs.id, body.id))
      .returning({ id: cmsFaqs.id });
    if (!row) return NextResponse.json({ ok: false, error: "That FAQ no longer exists. Refresh the list." }, { status: 404 });
    await writeAuditLogStrict(ctx.user.id, "CMS_FAQ_UPDATED", "cms_faqs", body.id);
    revalidateTag("site-runtime");
    revalidatePath("/faq");
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "job") {
    const [row] = await db
      .update(cmsJobs)
      .set({
        ...(typeof p.title === "string" && p.title.trim() ? { title: p.title.trim().slice(0, 120) } : {}),
        ...(typeof p.isActive === "boolean" ? { isActive: p.isActive } : {}),
        ...(typeof p.locationType === "string" && p.locationType.trim() ? { locationType: p.locationType.trim().slice(0, 80) } : {}),
        ...(typeof p.description === "string" && p.description.trim() ? { description: p.description.trim().slice(0, 4000) } : {}),
      })
      .where(eq(cmsJobs.id, body.id))
      .returning({ id: cmsJobs.id });
    if (!row) return NextResponse.json({ ok: false, error: "That job no longer exists. Refresh the list." }, { status: 404 });
    await writeAuditLogStrict(ctx.user.id, "CMS_JOB_UPDATED", "cms_jobs", body.id);
    revalidateTag("site-runtime");
    revalidatePath("/careers");
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Unsupported CMS update entity." }, { status: 400 });
}

async function handleDELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Only Super Admin may delete CMS records." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity");
  const id = searchParams.get("id");
  if (!entity || !id || !isUuid(id)) {
    return NextResponse.json({ ok: false, error: "Valid entity & id required." }, { status: 400 });
  }

  const db = getDb();
  let removedCount = 0;
  if (entity === "story") {
    removedCount = (await db.delete(cmsStories).where(eq(cmsStories.id, id)).returning({ id: cmsStories.id })).length;
    revalidatePath("/success-stories");
  } else if (entity === "blog") {
    const removed = await db.delete(cmsBlogPosts).where(eq(cmsBlogPosts.id, id)).returning({ slug: cmsBlogPosts.slug });
    removedCount = removed.length;
    revalidatePath("/blog");
    if (removed[0]?.slug) revalidatePath(`/blog/${removed[0].slug}`);
  } else if (entity === "job") {
    removedCount = (await db.delete(cmsJobs).where(eq(cmsJobs.id, id)).returning({ id: cmsJobs.id })).length;
    revalidatePath("/careers");
  } else if (entity === "faq") {
    removedCount = (await db.delete(cmsFaqs).where(eq(cmsFaqs.id, id)).returning({ id: cmsFaqs.id })).length;
    revalidatePath("/faq");
  } else if (entity === "application") {
    removedCount = (await db.delete(cmsJobApplications).where(eq(cmsJobApplications.id, id)).returning({ id: cmsJobApplications.id })).length;
  } else {
    return NextResponse.json({ ok: false, error: "Unsupported CMS delete entity." }, { status: 400 });
  }
  if (!removedCount) return NextResponse.json({ ok: false, error: "That record was already removed. Refresh the list." }, { status: 404 });

  await writeAuditLogStrict(ctx.user.id, `CMS_DELETE_${entity.toUpperCase()}`, `cms_${entity}`, id);
  revalidateTag("site-runtime");
  return NextResponse.json({ ok: true });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const PATCH = safeRoute(handlePATCH);
export const DELETE = safeRoute(handleDELETE);
