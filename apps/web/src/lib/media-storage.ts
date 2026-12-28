import { and, count, eq, sql } from "drizzle-orm";
import {
  encryptAtRest,
  generateRandomHex,
  isEncryptionConfigured,
  mediaBlobs,
  platformSettings,
  profileMedia,
  profiles,
} from "@justshadi/db";
import type { getDb } from "@/lib/db";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { processPrivateIdImage, processProtectedPortrait } from "@/lib/watermark";
import { sanitizeIdPdf } from "./id-pdf.ts";

export type AllowedMediaType = "PHOTO" | "VIDEO_60S" | "GOVT_ID" | "BIODATA_DOC";
export type AllowedMediaVisibility = "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";

export const MAX_MEDIA_FILE_BYTES = 3.5 * 1024 * 1024;
export const MAX_MEDIA_REQUEST_BYTES = 6 * 1024 * 1024;

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const ALLOWED_ID_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"]);
const ALLOWED_VIDEO_MIME = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export function detectMagicMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") return "video/mp4";
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video/webm";
  return null;
}

export async function resolveDefaultPhotoVisibility(db: ReturnType<typeof getDb>): Promise<AllowedMediaVisibility> {
  const [settings] = await db
    .select({ defaultPhotoVisibility: platformSettings.defaultPhotoVisibility })
    .from(platformSettings)
    .where(eq(platformSettings.id, 1))
    .limit(1);
  return settings?.defaultPhotoVisibility ?? "ALL_SIGNED_IN";
}

export type StoreMemberMediaResult =
  | {
      ok: true;
      mediaId: string;
      url: string;
      approvalStatus: string;
      exifStripped: boolean;
      visibility: AllowedMediaVisibility;
    }
  | { ok: false; status: number; error: string };

/**
 * Shared hardened upload pipeline used by both `/api/media/upload` and Studio member media controls.
 * Verifies magic bytes, strips EXIF GPS, bakes RGBA watermarks, seals blobs at rest, and locks per-type caps.
 */
export async function storeMemberMedia(
  db: ReturnType<typeof getDb>,
  params: {
    targetUserId: string;
    mediaType: AllowedMediaType;
    declaredMime: string;
    rawBuf: Buffer;
    visibility?: AllowedMediaVisibility;
    setPrimary?: boolean;
    autoApproveId?: boolean;
    /** Studio uploads are already reviewed by the staff member doing them; member uploads wait in the moderation queue. */
    uploadedByStaff?: boolean;
  }
): Promise<StoreMemberMediaResult> {
  const { targetUserId, mediaType, declaredMime, rawBuf } = params;
  if (rawBuf.byteLength > MAX_MEDIA_FILE_BYTES) {
    return { ok: false, status: 413, error: "Maximum file size is 3.5 MB for encrypted storage." };
  }

  const detectedMime = detectMagicMime(rawBuf);
  if (!detectedMime) {
    return { ok: false, status: 422, error: "Unsupported or unrecognized file signature." };
  }
  if (mediaType === "PHOTO" && (!ALLOWED_IMAGE_MIME.has(declaredMime) || !ALLOWED_IMAGE_MIME.has(detectedMime))) {
    return { ok: false, status: 422, error: "Only JPG, PNG, or WebP portraits are accepted." };
  }
  if (mediaType === "GOVT_ID" && (!ALLOWED_ID_MIME.has(declaredMime) || !ALLOWED_ID_MIME.has(detectedMime))) {
    return { ok: false, status: 422, error: "Government ID must be a valid JPG, PNG, WebP, or PDF." };
  }
  if (mediaType === "BIODATA_DOC" && (!ALLOWED_ID_MIME.has(declaredMime) || !ALLOWED_ID_MIME.has(detectedMime))) {
    return { ok: false, status: 422, error: "Source biodata must be a valid JPG, PNG, WebP, or PDF." };
  }
  if (mediaType === "VIDEO_60S" && (!ALLOWED_VIDEO_MIME.has(declaredMime) || !ALLOWED_VIDEO_MIME.has(detectedMime))) {
    return { ok: false, status: 422, error: "Video intro must be MP4, WebM, or MOV (under 3.5 MB)." };
  }

  const maxAllowed = mediaType === "PHOTO" ? 8 : mediaType === "GOVT_ID" || mediaType === "BIODATA_DOC" ? 3 : 2;
  const [existingCountRow] = await db
    .select({ value: count() })
    .from(profileMedia)
    .where(and(eq(profileMedia.userId, targetUserId), eq(profileMedia.mediaType, mediaType)));
  if (Number(existingCountRow?.value ?? 0) >= maxAllowed) {
    return {
      ok: false,
      status: 422,
      error: `Maximum ${maxAllowed} ${mediaType.toLowerCase()} uploads reached. Delete an older item first.`,
    };
  }

  const resolvedVisibility: AllowedMediaVisibility =
    mediaType === "GOVT_ID" || mediaType === "BIODATA_DOC"
      ? "ON_REQUEST"
      : (params.visibility ?? (await resolveDefaultPhotoVisibility(db)));
  const makePrimary = mediaType === "PHOTO" && params.setPrimary !== false;

  const baseKey = `media-${targetUserId.slice(0, 8)}-${generateRandomHex(8)}`;
  const watermarkedKey = `${baseKey}-wm`;
  let fileBuf = rawBuf;
  if (detectedMime === "application/pdf") {
    const checked = await sanitizeIdPdf(rawBuf);
    if (!checked.ok) return { ok: false, status: 422, error: checked.error };
    fileBuf = checked.bytes;
  }
  let storedOriginalBase64 = fileBuf.toString("base64");
  let storedWatermarkedBase64 = storedOriginalBase64;
  let storedMime = detectedMime;
  let didStripExif = false;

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

  const mustEncrypt = mediaType === "GOVT_ID" || mediaType === "BIODATA_DOC";
  const encrypted = mustEncrypt || isEncryptionConfigured();
  const seal = (b64: string, key: string) => (encrypted ? encryptAtRest(b64, key) : b64);
  const sealedOriginal = seal(storedOriginalBase64, baseKey);
  const sealedWatermarked = mediaType === "PHOTO" ? seal(storedWatermarkedBase64, watermarkedKey) : null;

  const inserted = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`media-upload:${targetUserId}`}))`);
    const [again] = await tx
      .select({ value: count() })
      .from(profileMedia)
      .where(and(eq(profileMedia.userId, targetUserId), eq(profileMedia.mediaType, mediaType)));
    if (Number(again?.value ?? 0) >= maxAllowed) return null;

    const approvalStatus =
      mediaType === "GOVT_ID"
        ? (params.autoApproveId ? "APPROVED" : "PENDING")
        : mediaType === "BIODATA_DOC" || params.uploadedByStaff
          ? "APPROVED"
          : "PENDING";

    await tx.insert(mediaBlobs).values({ mediaKey: baseKey, mimeType: storedMime, dataBase64: sealedOriginal });
    if (mediaType === "PHOTO" && sealedWatermarked) {
      await tx.insert(mediaBlobs).values({ mediaKey: watermarkedKey, mimeType: storedMime, dataBase64: sealedWatermarked });
      // A photo still under review must not displace the portrait members can currently see; it takes over on approval.
      if (makePrimary && approvalStatus === "APPROVED") {
        await tx
          .update(profileMedia)
          .set({ isPrimary: false })
          .where(and(eq(profileMedia.userId, targetUserId), eq(profileMedia.mediaType, "PHOTO")));
      }
    }

    const [row] = await tx
      .insert(profileMedia)
      .values({
        userId: targetUserId,
        mediaType,
        storageKeyOriginal: baseKey,
        storageKeyWatermarked: mediaType === "PHOTO" ? watermarkedKey : baseKey,
        isPrimary: makePrimary,
        visibility: resolvedVisibility,
        approvalStatus,
        exifStripped: didStripExif,
      })
      .returning();
    return row;
  });

  if (!inserted) {
    return {
      ok: false,
      status: 422,
      error: `Maximum ${maxAllowed} ${mediaType.toLowerCase()} uploads reached. Delete an older item first.`,
    };
  }

  if (mediaType === "GOVT_ID" || mediaType === "BIODATA_DOC") {
    await db.update(profiles).set({ updatedAt: new Date() }).where(eq(profiles.userId, targetUserId));
  } else {
    invalidateDirectoryCache();
  }

  return {
    ok: true,
    mediaId: inserted.id,
    url: `/api/media/${inserted.id}`,
    approvalStatus: inserted.approvalStatus,
    exifStripped: didStripExif,
    visibility: resolvedVisibility,
  };
}

/**
 * Reads a multipart body with a hard byte cap, whatever the client declares. The old check trusted Content-Length, which a
 * chunked request simply omits. Returns "too_large" past the cap, null when the body is not valid multipart.
 */
export async function readCappedFormData(req: Request, maxBytes: number = MAX_MEDIA_REQUEST_BYTES): Promise<FormData | "too_large" | null> {
  const declared = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) return "too_large";
  if (!req.body) return null;
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return "too_large";
    }
    chunks.push(value);
  }
  try {
    return await new Response(Buffer.concat(chunks), { headers: { "content-type": req.headers.get("content-type") ?? "" } }).formData();
  } catch {
    return null;
  }
}
