import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { eq } from "drizzle-orm";
import { mediaBlobs, platformSettings, type DeskConfig, type ShowcaseMediaConfig } from "@justshadi/db";
import { getSessionContext, isSuperAdmin, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";
import { detectMagicMime, MAX_MEDIA_REQUEST_BYTES, readCappedFormData } from "@/lib/media-storage";
import {
  MAX_SHOWCASE_VIDEO_BYTES,
  SHOWCASE_POSTER_BLOB_KEY,
  SHOWCASE_VIDEO_BLOB_KEY,
} from "@/lib/showcase-media";

const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const ALLOWED_POSTER_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Only Super Admin may inspect homepage showcase media." }, { status: 403 });
  }

  const db = getDb();
  const [settings] = await db
    .select({ deskConfig: platformSettings.deskConfig })
    .from(platformSettings)
    .where(eq(platformSettings.id, 1))
    .limit(1);

  return NextResponse.json({
    ok: true,
    showcaseMedia: settings?.deskConfig?.showcaseMedia ?? { type: "image" },
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Only Super Admin may update homepage showcase video." }, { status: 403 });
  }

  const form = await readCappedFormData(req, MAX_MEDIA_REQUEST_BYTES);
  if (form === "too_large") {
    return NextResponse.json({ ok: false, error: "Compressed upload exceeds safe 3.5 MB web delivery cap." }, { status: 413 });
  }
  if (!form) {
    return NextResponse.json({ ok: false, error: "Invalid multipart form data." }, { status: 400 });
  }

  const file = form.get("video");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "Please attach a compressed video file." }, { status: 422 });
  }
  const rawBuf = Buffer.from(await file.arrayBuffer());
  if (rawBuf.byteLength > MAX_SHOWCASE_VIDEO_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Compressed video exceeds 3.5 MB limit. Please trim duration or re-compress." },
      { status: 413 }
    );
  }

  const detectedVideoMime = detectMagicMime(rawBuf);
  if (!detectedVideoMime || !ALLOWED_VIDEO_TYPES.has(detectedVideoMime)) {
    return NextResponse.json(
      { ok: false, error: "Homepage showcase video must be compressed as WebM (VP9) or MP4." },
      { status: 422 }
    );
  }

  let posterBuf: Buffer | null = null;
  let posterMime: string | null = null;
  const posterFile = form.get("poster");
  if (posterFile instanceof File && posterFile.size > 0 && posterFile.size <= 512 * 1024) {
    const candidate = Buffer.from(await posterFile.arrayBuffer());
    const detectedPoster = detectMagicMime(candidate);
    if (detectedPoster && ALLOWED_POSTER_TYPES.has(detectedPoster)) {
      posterBuf = candidate;
      posterMime = detectedPoster;
    }
  }

  const parsePositiveInt = (name: string, fallback?: number) => {
    const n = Number(form.get(name));
    return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
  };
  const mutedByDefault = form.get("mutedByDefault") !== "false";
  const nowIso = new Date().toISOString();

  const db = getDb();

  await db
    .insert(mediaBlobs)
    .values({
      mediaKey: SHOWCASE_VIDEO_BLOB_KEY,
      mimeType: detectedVideoMime,
      dataBase64: rawBuf.toString("base64"),
    })
    .onConflictDoUpdate({
      target: mediaBlobs.mediaKey,
      set: {
        mimeType: detectedVideoMime,
        dataBase64: rawBuf.toString("base64"),
      },
    });

  if (posterBuf && posterMime) {
    await db
      .insert(mediaBlobs)
      .values({
        mediaKey: SHOWCASE_POSTER_BLOB_KEY,
        mimeType: posterMime,
        dataBase64: posterBuf.toString("base64"),
      })
      .onConflictDoUpdate({
        target: mediaBlobs.mediaKey,
        set: {
          mimeType: posterMime,
          dataBase64: posterBuf.toString("base64"),
        },
      });
  } else {
    await db.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, SHOWCASE_POSTER_BLOB_KEY));
  }

  const [cur] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  const prevConfig = (cur?.deskConfig ?? {}) as DeskConfig;
  const nextShowcase: ShowcaseMediaConfig = {
    type: "video",
    videoBlobKey: SHOWCASE_VIDEO_BLOB_KEY,
    ...(posterBuf ? { posterBlobKey: SHOWCASE_POSTER_BLOB_KEY } : {}),
    mimeType: detectedVideoMime,
    byteSize: rawBuf.byteLength,
    originalByteSize: parsePositiveInt("originalByteSize", rawBuf.byteLength),
    durationSec: parsePositiveInt("durationSec"),
    width: parsePositiveInt("width"),
    height: parsePositiveInt("height"),
    mutedByDefault,
    updatedAt: nowIso,
  };

  const nextConfig: DeskConfig = {
    ...prevConfig,
    showcaseMedia: nextShowcase,
  };

  await db
    .update(platformSettings)
    .set({
      deskConfig: nextConfig,
      updatedAt: new Date(),
    })
    .where(eq(platformSettings.id, 1));

  await writeAuditLogStrict(ctx.user.id, "CMS_SHOWCASE_VIDEO_UPDATED", "platform_settings", "1", {
    mimeType: detectedVideoMime,
    byteSize: rawBuf.byteLength,
  });

  revalidateTag("site-runtime");
  revalidatePath("/");

  return NextResponse.json({
    ok: true,
    showcaseMedia: nextShowcase,
  });
}

async function handleDELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Only Super Admin may reset homepage showcase media." }, { status: 403 });
  }

  const db = getDb();
  await Promise.all([
    db.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, SHOWCASE_VIDEO_BLOB_KEY)),
    db.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, SHOWCASE_POSTER_BLOB_KEY)),
  ]);

  const [cur] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  const prevConfig = (cur?.deskConfig ?? {}) as DeskConfig;
  const resetShowcase: ShowcaseMediaConfig = {
    type: "image",
    updatedAt: new Date().toISOString(),
  };

  await db
    .update(platformSettings)
    .set({
      deskConfig: {
        ...prevConfig,
        showcaseMedia: resetShowcase,
      },
      updatedAt: new Date(),
    })
    .where(eq(platformSettings.id, 1));

  await writeAuditLogStrict(ctx.user.id, "CMS_SHOWCASE_VIDEO_RESET", "platform_settings", "1");
  revalidateTag("site-runtime");
  revalidatePath("/");

  return NextResponse.json({ ok: true, showcaseMedia: resetShowcase });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const DELETE = safeRoute(handleDELETE);
