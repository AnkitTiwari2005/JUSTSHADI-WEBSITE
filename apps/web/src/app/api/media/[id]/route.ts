import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { interests, mediaBlobs, photoAccessRequests, profileMedia, userBlocks } from "@justshadi/db";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  }
  const { id } = await context.params;
  const db = getDb();
  const [media] = await db.select().from(profileMedia).where(eq(profileMedia.id, id)).limit(1);
  if (!media) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  // Strictly require authentication for ALL non-public member blobs
  const ctx = await getSessionContext(req);
  if (!ctx) {
    return NextResponse.json({ ok: false, error: "Sign in to view protected member media." }, { status: 401 });
  }

  const isOwner = ctx.effectiveUserId === media.userId || ctx.user.id === media.userId;
  const isStaff = isStaffRole(ctx.user.role);

  // Government IDs can ONLY be inspected by the owner or approved staff moderators
  if (media.mediaType === "GOVT_ID" && !isOwner && !isStaff) {
    return NextResponse.json({ ok: false, error: "Forbidden: ID verification documents are strictly restricted." }, { status: 403 });
  }

  if (!isOwner && !isStaff) {
    // Block check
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

  const [blob] = await db
    .select()
    .from(mediaBlobs)
    .where(eq(mediaBlobs.mediaKey, media.storageKeyWatermarked ?? media.storageKeyOriginal))
    .limit(1);

  if (!blob) {
    return NextResponse.json({ ok: false, error: "Media object missing." }, { status: 404 });
  }

  const binary = Buffer.from(blob.dataBase64, "base64");
  return new NextResponse(binary, {
    status: 200,
    headers: {
      "Content-Type": blob.mimeType,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `inline; filename="protected-${media.id.slice(0, 8)}"`,
    },
  });
}
