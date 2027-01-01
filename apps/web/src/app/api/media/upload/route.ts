import { NextResponse } from "next/server";
import { getClientIp, getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { forbidDelegate, forbidStaff, requirePhoneVerified } from "@/lib/guards";
import {
  MAX_MEDIA_FILE_BYTES,
  MAX_MEDIA_REQUEST_BYTES,
  readCappedFormData,
  storeMemberMedia,
  type AllowedMediaType,
  type AllowedMediaVisibility,
} from "@/lib/media-storage";
import { safeRoute } from "@/lib/api-safe";
import { checkSharedRateLimit } from "@/lib/shared-rate-limit";

function parseVisibility(raw: unknown): AllowedMediaVisibility | undefined {
  if (raw === "ALL_SIGNED_IN" || raw === "ACCEPTED_ONLY" || raw === "ON_REQUEST") return raw;
  return undefined;
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to upload media." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  // Uploads (especially ID documents) belong to the account owner: never a family delegate, never an unverified phone.
  const denied = forbidDelegate(ctx, "Family delegates cannot upload media for this account.") ?? requirePhoneVerified(ctx);
  if (denied) return denied;

  const declaredLen = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLen) && declaredLen > MAX_MEDIA_REQUEST_BYTES) {
    return NextResponse.json({ ok: false, error: "File is too large (max 3.5 MB)." }, { status: 413 });
  }

  const ip = getClientIp(req);
  if (!(await checkSharedRateLimit(`upload:${ctx.effectiveUserId}:${ip}`, 15, 10 * 60 * 1000))) {
    return NextResponse.json({ ok: false, error: "Too many uploads. Please wait a few minutes." }, { status: 429 });
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let mediaType: AllowedMediaType = "PHOTO";
    let visibility: AllowedMediaVisibility | undefined;
    let declaredMime = "image/jpeg";
    let rawBuf: Buffer;

    if (contentType.includes("multipart/form-data")) {
      const parsed = await readCappedFormData(req);
      if (parsed === "too_large") return NextResponse.json({ ok: false, error: "File is too large (max 3.5 MB)." }, { status: 413 });
      if (!parsed) return NextResponse.json({ ok: false, error: "Upload could not be read. Please try again." }, { status: 400 });
      const form = parsed;
      const file = form.get("file");
      const rawType = String(form.get("mediaType") ?? "PHOTO");
      if (rawType === "VIDEO_60S" || rawType === "GOVT_ID") mediaType = rawType;
      visibility = parseVisibility(form.get("visibility"));

      if (!(file instanceof File)) {
        return NextResponse.json({ ok: false, error: "Please attach a file." }, { status: 400 });
      }
      if (file.size > MAX_MEDIA_FILE_BYTES) {
        return NextResponse.json({ ok: false, error: "Maximum file size is 3.5 MB for encrypted storage." }, { status: 413 });
      }
      declaredMime = (file.type || "image/jpeg").toLowerCase();
      rawBuf = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await readJsonBody<{
        mediaType?: AllowedMediaType;
        visibility?: AllowedMediaVisibility;
        mimeType?: string;
        dataBase64?: string;
      }>(req, MAX_MEDIA_REQUEST_BYTES);
      if (!body) {
        return NextResponse.json({ ok: false, error: "Invalid upload payload." }, { status: 400 });
      }
      if (body.mediaType === "VIDEO_60S" || body.mediaType === "GOVT_ID") mediaType = body.mediaType;
      visibility = parseVisibility(body.visibility);
      declaredMime = (body.mimeType ?? "image/jpeg").toLowerCase();
      const cleaned = (body.dataBase64 ?? "").replace(/^data:[^;]+;base64,/, "");
      if (!cleaned || cleaned.length > 4_900_000) {
        return NextResponse.json({ ok: false, error: "Missing or oversized payload." }, { status: 400 });
      }
      rawBuf = Buffer.from(cleaned, "base64");
    }

    const db = getDb();
    const res = await storeMemberMedia(db, {
      targetUserId: ctx.effectiveUserId,
      mediaType,
      declaredMime,
      rawBuf,
      visibility,
      setPrimary: mediaType === "PHOTO",
    });

    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status });
    }

    await writeAuditLog(ctx.user.id, `MEDIA_UPLOAD_${mediaType}`, "profile_media", res.mediaId);

    return NextResponse.json({
      ok: true,
      mediaId: res.mediaId,
      url: res.url,
      approvalStatus: res.approvalStatus,
      exifStripped: res.exifStripped,
      message:
        mediaType === "GOVT_ID"
          ? "Government ID stored encrypted and queued for Blue-Shield verification."
          : mediaType === "PHOTO"
            ? "Photo uploaded (location data removed, watermark applied). Other members will see it once our team has reviewed it."
            : "Video uploaded. Other members will see it once our team has reviewed it.",
    });
  } catch (err) {
    console.error("[media/upload] failed:", err);
    if (err instanceof Error && /DATA_ENCRYPTION_KEY/.test(err.message)) {
      return NextResponse.json({ ok: false, error: "Secure document storage is not available right now. Please try again later." }, { status: 503 });
    }
    return NextResponse.json({ ok: false, error: "Media upload failed. Check file format and try again." }, { status: 400 });
  }
}

export const POST = safeRoute(handlePOST);
