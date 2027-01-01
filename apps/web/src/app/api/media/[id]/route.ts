import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { decryptAtRest, interests, mediaBlobs, photoAccessRequests, profileMedia, profiles, userBlocks, users } from "@justshadi/db";
import { getSessionContext, checkRateLimit, isBillingOrRmRole, isStaffRole, writeAuditLog } from "@/lib/auth";
import { forbidDelegate } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";
import { PdfPreviewError, renderPdfPageToJpeg } from "@/lib/server-pdf-preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleGET(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  }
  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ ok: false, error: "Invalid media reference." }, { status: 400 });
  }

  const ctx = await getSessionContext(req);
  if (!ctx) {
    return NextResponse.json({ ok: false, error: "Sign in to view protected member media." }, { status: 401 });
  }

  const db = getDb();
  const [media] = await db.select().from(profileMedia).where(eq(profileMedia.id, id)).limit(1);
  if (!media) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const isOwner = ctx.effectiveUserId === media.userId || ctx.user.id === media.userId;
  const isStaff = isStaffRole(ctx.user.role);

  // ID documents and uploaded source biodatas contain private phone numbers/addresses: never expose to other members.
  if (media.mediaType === "GOVT_ID" && !isOwner && !isBillingOrRmRole(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Forbidden: ID verification documents are strictly restricted." }, { status: 403 });
  }
  if (media.mediaType === "BIODATA_DOC" && !isOwner && !isStaff) {
    return NextResponse.json({ ok: false, error: "Forbidden: Source biodata documents are staff-only." }, { status: 403 });
  }
  // A delegate acting as the owner must not be able to pull the owner's ID document or source biodata.
  if ((media.mediaType === "GOVT_ID" || media.mediaType === "BIODATA_DOC") && isOwner && ctx.actingAsDelegate) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  if (!isOwner && !isStaff) {
    if (media.approvalStatus !== "APPROVED") {
      return NextResponse.json({ ok: false, error: "Media awaiting moderation." }, { status: 403 });
    }

    // Other members only ever see media of a live, visible member. Suspended, paused, deletion-pending and staff
    // accounts' photos must stop being served the moment their status changes (the directory list is cached, the media is not).
    const [owner] = await db
      .select({ status: users.accountStatus, role: users.role, paused: profiles.isPaused })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(eq(users.id, media.userId))
      .limit(1);
    if (!owner || owner.status !== "ACTIVE" || owner.role !== "MEMBER" || owner.paused) {
      return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
    }

    const [blk] = await db
      .select()
      .from(userBlocks)
      .where(
        or(
          and(eq(userBlocks.blockerId, media.userId), eq(userBlocks.blockedId, ctx.effectiveUserId)),
          and(eq(userBlocks.blockerId, ctx.effectiveUserId), eq(userBlocks.blockedId, media.userId))
        )
      )
      .limit(1);
    if (blk) {
      return NextResponse.json({ ok: false, error: "Access blocked." }, { status: 403 });
    }

    if (media.visibility === "ACCEPTED_ONLY") {
      const [acc] = await db
        .select()
        .from(interests)
        .where(
          and(
            eq(interests.status, "ACCEPTED"),
            or(
              and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, media.userId)),
              and(eq(interests.senderId, media.userId), eq(interests.receiverId, ctx.effectiveUserId))
            )
          )
        )
        .limit(1);
      if (!acc) {
        return NextResponse.json({ ok: false, error: "Photo visible only to accepted matches." }, { status: 403 });
      }
    } else if (media.visibility === "ON_REQUEST") {
      const [reqRow] = await db
        .select()
        .from(photoAccessRequests)
        .where(
          and(
            eq(photoAccessRequests.requesterId, ctx.effectiveUserId),
            eq(photoAccessRequests.ownerId, media.userId),
            eq(photoAccessRequests.status, "APPROVED")
          )
        )
        .limit(1);
      if (!reqRow) {
        return NextResponse.json({ ok: false, error: "Photo access approval required." }, { status: 403 });
      }
    }
  }

  const reqVariant = new URL(req.url).searchParams.get("variant");
  // The clean, unwatermarked original is for the account holder; a family delegate gets the same copy as everyone else.
  const wantOwnerOriginal = isOwner && (!ctx.actingAsDelegate || ctx.user.id === media.userId) && reqVariant === "original";
  const keyToServe = wantOwnerOriginal ? media.storageKeyOriginal : (media.storageKeyWatermarked ?? media.storageKeyOriginal);
  const [blob] = await db.select().from(mediaBlobs).where(eq(mediaBlobs.mediaKey, keyToServe)).limit(1);
  if (!blob) {
    return NextResponse.json({ ok: false, error: "Media object missing." }, { status: 404 });
  }

  let binary: Buffer;
  try {
    binary = Buffer.from(decryptAtRest(blob.dataBase64, blob.mediaKey), "base64");
  } catch (err) {
    console.error("[media] decrypt failed:", err);
    return NextResponse.json({ ok: false, error: "Media temporarily unavailable." }, { status: 503 });
  }
  if (media.mediaType === "GOVT_ID" && !isOwner) {
    // Every staff read of an identity document leaves a trace.
    await writeAuditLog(ctx.user.id, "ID_DOCUMENT_VIEWED", "profile_media", media.id, { ownerId: media.userId });
  }
  const reqUrl = new URL(req.url);
  const isPdf = blob.mimeType === "application/pdf";
  const wantInline = reqUrl.searchParams.get("inline") === "1";
  const wantImageRender = reqUrl.searchParams.get("render") === "image";

  // Server-side PDF-to-JPEG rendering for universal older-Chrome / Windows 7 compatibility
  // (bypasses Vercel's 4.5 MB POST cap because bytes are read directly from encrypted DB storage).
  if (isPdf && wantImageRender) {
    // Only the Studio viewer uses this. Rendering costs server memory, so members are not offered it.
    if (!isStaff) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }
    if (!checkRateLimit(`media-pdf-img:${ctx.user.id}`, 90, 60_000)) {
      return NextResponse.json({ ok: false, error: "Too many PDF preview requests. Please wait a moment." }, { status: 429 });
    }
    const page = Number(reqUrl.searchParams.get("page") || "1");
    const width = Number(reqUrl.searchParams.get("width") || "1100");
    try {
      const rendered = await renderPdfPageToJpeg(binary, { page, width });
      return new NextResponse(new Uint8Array(rendered.jpeg), {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "private, no-store, max-age=0",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "X-PDF-Page-Count": String(rendered.pageCount),
          "X-PDF-Page": String(rendered.page),
          "X-PDF-Width": String(rendered.width),
          "X-PDF-Height": String(rendered.height),
        },
      });
    } catch (err) {
      if (err instanceof PdfPreviewError) {
        const msg = err.status === 413 ? "PDF file is too large or too complex for preview." : "Could not render PDF preview.";
        return NextResponse.json({ ok: false, error: msg }, { status: err.status });
      }
      throw err;
    }
  }

  const safeContentType =
    blob.mimeType.startsWith("image/") || blob.mimeType.startsWith("video/") || isPdf
      ? blob.mimeType
      : "application/octet-stream";

  return new NextResponse(new Uint8Array(binary), {
    status: 200,
    headers: {
      "Content-Type": safeContentType,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": `${isPdf && !wantInline ? "attachment" : "inline"}; filename="protected-${media.id.slice(0, 8)}${isPdf ? ".pdf" : ""}"`,
    },
  });
}

async function handleDELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  }
  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ ok: false, error: "Invalid media reference." }, { status: 400 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const denied = forbidDelegate(ctx, "Family delegates cannot delete member media.");
  if (denied) return denied;

  const db = getDb();
  const [media] = await db.select().from(profileMedia).where(eq(profileMedia.id, id)).limit(1);
  if (!media) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  if (media.userId !== ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  await db.transaction(async (tx) => {
    await tx.delete(profileMedia).where(eq(profileMedia.id, media.id));
    await tx.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, media.storageKeyOriginal));
    if (media.storageKeyWatermarked && media.storageKeyWatermarked !== media.storageKeyOriginal) {
      await tx.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, media.storageKeyWatermarked));
    }
  });

  if (media.mediaType !== "GOVT_ID") invalidateDirectoryCache();

  return NextResponse.json({ ok: true, message: "Media removed permanently." });
}

export const GET = safeRoute(handleGET);
export const DELETE = safeRoute(handleDELETE);
