import { NextResponse } from "next/server";
import { and, count, eq, sql } from "drizzle-orm";
import { encryptAtRest, generateRandomHex, isEncryptionConfigured, mediaBlobs, profileMedia, profiles } from "@justshadi/db";
import { checkRateLimit, getClientIp, getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { forbidDelegate, requirePhoneVerified } from "@/lib/guards";
import { processPrivateIdImage, processProtectedPortrait } from "@/lib/watermark";

const MAX_REQUEST_BYTES = 6 * 1024 * 1024; // 3.5 MB file + multipart / base64 overhead
const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const ALLOWED_ID_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"]);
const ALLOWED_VIDEO_MIME = new Set(["video/mp4", "video/webm", "video/quicktime"]);

function detectMagicMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") return "video/mp4";
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video/webm";
  return null;
}

export async function POST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to upload media." }, { status: 401 });

  // Uploads (especially ID documents) belong to the account owner: never a family delegate, never an unverified phone.
  const denied = forbidDelegate(ctx, "Family delegates cannot upload media for this account.") ?? requirePhoneVerified(ctx);
  if (denied) return denied;

  // Cheap pre-check so oversized bodies are refused before they are buffered in memory.
  const declaredLen = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLen) && declaredLen > MAX_REQUEST_BYTES) {
    return NextResponse.json({ ok: false, error: "File is too large (max 3.5 MB)." }, { status: 413 });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(`upload:${ctx.effectiveUserId}:${ip}`, 15, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many uploads. Please wait a few minutes." }, { status: 429 });
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let mediaType: "PHOTO" | "VIDEO_60S" | "GOVT_ID" = "PHOTO";
    let visibility: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST" = "ALL_SIGNED_IN";
    let declaredMime = "image/jpeg";
    let rawBuf: Buffer;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      const rawType = String(form.get("mediaType") ?? "PHOTO");
      const rawVis = String(form.get("visibility") ?? "ALL_SIGNED_IN");
      if (rawType === "VIDEO_60S" || rawType === "GOVT_ID") mediaType = rawType;
      if (rawVis === "ACCEPTED_ONLY" || rawVis === "ON_REQUEST") visibility = rawVis;

      if (!(file instanceof File)) {
        return NextResponse.json({ ok: false, error: "Please attach a file." }, { status: 400 });
      }
      if (file.size > 3.5 * 1024 * 1024) {
        return NextResponse.json({ ok: false, error: "Maximum file size is 3.5 MB for encrypted storage." }, { status: 413 });
      }
      declaredMime = (file.type || "image/jpeg").toLowerCase();
      rawBuf = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await readJsonBody<{
        mediaType?: "PHOTO" | "VIDEO_60S" | "GOVT_ID";
        visibility?: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
        mimeType?: string;
        dataBase64?: string;
      }>(req, MAX_REQUEST_BYTES);
      if (!body) {
        return NextResponse.json({ ok: false, error: "Invalid upload payload." }, { status: 400 });
      }
      if (body.mediaType === "VIDEO_60S" || body.mediaType === "GOVT_ID") mediaType = body.mediaType;
      if (body.visibility === "ACCEPTED_ONLY" || body.visibility === "ON_REQUEST") visibility = body.visibility;
      declaredMime = (body.mimeType ?? "image/jpeg").toLowerCase();
      const cleaned = (body.dataBase64 ?? "").replace(/^data:[^;]+;base64,/, "");
      if (!cleaned || cleaned.length > 4_900_000) {
        return NextResponse.json({ ok: false, error: "Missing or oversized payload." }, { status: 400 });
      }
      rawBuf = Buffer.from(cleaned, "base64");
    }

    // Strict MIME + Magic-Byte defense (eliminates SVG / HTML Stored XSS uploads)
    const detectedMime = detectMagicMime(rawBuf);
    if (!detectedMime) {
      return NextResponse.json({ ok: false, error: "Unsupported or unrecognized file signature." }, { status: 422 });
    }
    if (mediaType === "PHOTO" && (!ALLOWED_IMAGE_MIME.has(declaredMime) || !ALLOWED_IMAGE_MIME.has(detectedMime))) {
      return NextResponse.json({ ok: false, error: "Only JPG, PNG, or WebP portraits are accepted." }, { status: 422 });
    }
    if (mediaType === "GOVT_ID" && (!ALLOWED_ID_MIME.has(declaredMime) || !ALLOWED_ID_MIME.has(detectedMime))) {
      return NextResponse.json({ ok: false, error: "Government ID must be a valid JPG, PNG, WebP, or PDF." }, { status: 422 });
    }
    if (mediaType === "VIDEO_60S" && (!ALLOWED_VIDEO_MIME.has(declaredMime) || !ALLOWED_VIDEO_MIME.has(detectedMime))) {
      return NextResponse.json({ ok: false, error: "Video intro must be MP4, WebM, or MOV (under 3.5 MB)." }, { status: 422 });
    }

    const db = getDb();
    const [existingCountRow] = await db
      .select({ value: count() })
      .from(profileMedia)
      .where(and(eq(profileMedia.userId, ctx.effectiveUserId), eq(profileMedia.mediaType, mediaType)));
    const maxAllowed = mediaType === "PHOTO" ? 8 : mediaType === "GOVT_ID" ? 3 : 2;
    if (Number(existingCountRow?.value ?? 0) >= maxAllowed) {
      return NextResponse.json(
        { ok: false, error: `Maximum ${maxAllowed} ${mediaType.toLowerCase()} uploads reached. Delete an older item first.` },
        { status: 422 }
      );
    }

    const baseKey = `media-${ctx.effectiveUserId.slice(0, 8)}-${generateRandomHex(8)}`;
    const watermarkedKey = `${baseKey}-wm`;
    let storedOriginalBase64 = rawBuf.toString("base64");
    let storedWatermarkedBase64 = storedOriginalBase64;
    let storedMime = detectedMime;
    let didStripExif = false;

    // Server-side EXIF removal + runtime-font-free RGBA WebP watermark compositing
    if (detectedMime.startsWith("image/")) {
      if (mediaType === "PHOTO") {
        const processed = await processProtectedPortrait(rawBuf);
        storedOriginalBase64 = processed.cleanBase64;
        storedWatermarkedBase64 = processed.watermarkedBase64;
        storedMime = processed.mimeType;
        didStripExif = true;
      } else {
        const processedId = await processPrivateIdImage(rawBuf);
        storedOriginalBase64 = processedId.cleanBase64;
        storedWatermarkedBase64 = processedId.cleanBase64;
        storedMime = processedId.mimeType;
        didStripExif = true;
      }
    }

    // AES-256-GCM at rest, bound to the blob key (AAD) so ciphertext cannot be swapped between rows.
    // ID documents are ALWAYS encrypted (production without DATA_ENCRYPTION_KEY refuses the upload).
    // Photos/videos are encrypted whenever a key is configured.
    const mustEncrypt = mediaType === "GOVT_ID";
    const encrypted = mustEncrypt || isEncryptionConfigured();
    const seal = (b64: string, key: string) => (encrypted ? encryptAtRest(b64, key) : b64);
    const sealedOriginal = seal(storedOriginalBase64, baseKey);
    const sealedWatermarked = mediaType === "PHOTO" ? seal(storedWatermarkedBase64, watermarkedKey) : null;

    // Blobs + metadata are written atomically so a failure cannot leave an orphan blob or a row pointing at nothing.
    const maxPerType = mediaType === "PHOTO" ? 8 : mediaType === "GOVT_ID" ? 3 : 2;
    const inserted = await db.transaction(async (tx) => {
      // Serialize per owner so N parallel uploads cannot all pass the cap check above and blow past it.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`media-upload:${ctx.effectiveUserId}`}))`);
      const [again] = await tx
        .select({ value: count() })
        .from(profileMedia)
        .where(and(eq(profileMedia.userId, ctx.effectiveUserId), eq(profileMedia.mediaType, mediaType)));
      if (Number(again?.value ?? 0) >= maxPerType) return null;
      await tx.insert(mediaBlobs).values({ mediaKey: baseKey, mimeType: storedMime, dataBase64: sealedOriginal });
      if (mediaType === "PHOTO" && sealedWatermarked) {
        await tx.insert(mediaBlobs).values({ mediaKey: watermarkedKey, mimeType: storedMime, dataBase64: sealedWatermarked });
        await tx
          .update(profileMedia)
          .set({ isPrimary: false })
          .where(and(eq(profileMedia.userId, ctx.effectiveUserId), eq(profileMedia.mediaType, "PHOTO")));
      }
      const [row] = await tx
        .insert(profileMedia)
        .values({
          userId: ctx.effectiveUserId,
          mediaType,
          storageKeyOriginal: baseKey,
          storageKeyWatermarked: mediaType === "PHOTO" ? watermarkedKey : baseKey,
          isPrimary: mediaType === "PHOTO",
          visibility: mediaType === "GOVT_ID" ? "ON_REQUEST" : visibility,
          approvalStatus: mediaType === "GOVT_ID" ? "PENDING" : "APPROVED",
          exifStripped: didStripExif,
        })
        .returning();
      return row;
    });

    if (!inserted) {
      return NextResponse.json(
        { ok: false, error: `Maximum ${maxPerType} ${mediaType.toLowerCase()} uploads reached. Delete an older item first.` },
        { status: 422 }
      );
    }

    if (mediaType === "GOVT_ID") {
      await db.update(profiles).set({ updatedAt: new Date() }).where(eq(profiles.userId, ctx.effectiveUserId));
    }

    if (mediaType !== "GOVT_ID") invalidateDirectoryCache();

    await writeAuditLog(ctx.user.id, `MEDIA_UPLOAD_${mediaType}`, "profile_media", inserted?.id ?? null);

    return NextResponse.json({
      ok: true,
      mediaId: inserted?.id,
      url: inserted ? `/api/media/${inserted.id}` : undefined,
      approvalStatus: inserted?.approvalStatus,
      exifStripped: didStripExif,
      message:
        mediaType === "GOVT_ID"
          ? "Government ID stored encrypted and queued for Blue-Shield verification."
          : mediaType === "PHOTO"
            ? "Portrait uploaded cleanly: EXIF GPS metadata removed & JustShadi watermark applied."
            : "60-second intro video uploaded cleanly under private gating.",
    });
  } catch (err) {
    console.error("[media/upload] failed:", err);
    if (err instanceof Error && /DATA_ENCRYPTION_KEY/.test(err.message)) {
      return NextResponse.json({ ok: false, error: "Secure document storage is not available right now. Please try again later." }, { status: 503 });
    }
    return NextResponse.json({ ok: false, error: "Media upload failed. Check file format and try again." }, { status: 400 });
  }
}
