import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { notifications, profileMedia, profiles, users } from "@justshadi/db";
import { COMMUNITY_CANONICAL_MAP } from "@justshadi/shared";
import { getSessionContext, isStaffRole, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, profiles: [], pendingMedia: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const profRows = await db
    .select({
      userId: profiles.userId,
      memberCode: users.memberCode,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
      gender: profiles.gender,
      communitySlug: profiles.communitySlug,
      citySlug: profiles.citySlug,
      ownGotra: profiles.ownGotra,
      educationDetail: profiles.educationDetail,
      occupationTitle: profiles.occupationTitle,
      blueShieldVerified: profiles.blueShieldVerified,
      accountStatus: users.accountStatus,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .orderBy(desc(profiles.createdAt))
    .limit(50);

  const mediaRows = await db
    .select({
      id: profileMedia.id,
      userId: profileMedia.userId,
      mediaType: profileMedia.mediaType,
      approvalStatus: profileMedia.approvalStatus,
      createdAt: profileMedia.createdAt,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
    })
    .from(profileMedia)
    .innerJoin(profiles, eq(profileMedia.userId, profiles.userId))
    .orderBy(desc(profileMedia.createdAt))
    .limit(30);

  return NextResponse.json({
    ok: true,
    profiles: profRows,
    mediaQueue: mediaRows.map((m) => ({
      ...m,
      previewUrl: `/api/media/${m.id}`,
    })),
  });
}

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    action?: "approve_blue_shield" | "approve_media" | "reject_media" | "edit_profile";
    userId?: string;
    mediaId?: string;
    communitySlug?: string;
    citySlug?: string;
    ownGotra?: string;
    educationDetail?: string;
    occupationTitle?: string;
  }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const db = getDb();

  if (body.action === "approve_blue_shield" && body.userId && UUID_RE.test(body.userId)) {
    const [target] = await db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.userId, body.userId)).limit(1);
    if (!target) return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });

    await db
      .update(profiles)
      .set({ blueShieldVerified: true, updatedAt: new Date() })
      .where(eq(profiles.userId, body.userId));
    await db.insert(notifications).values({
      userId: body.userId,
      kind: "VERIFICATION_APPROVED",
      title: "Blue-Shield ID Verification Approved",
      body: "Your profile now displays the verified Blue-Shield badge across Search and Swipe.",
      href: `/app/profile/${body.userId}`,
    });
    await writeAuditLog(ctx.user.id, "BLUE_SHIELD_APPROVED", "profiles", body.userId);
    return NextResponse.json({ ok: true });
  }

  if ((body.action === "approve_media" || body.action === "reject_media") && body.mediaId && UUID_RE.test(body.mediaId)) {
    const status = body.action === "approve_media" ? "APPROVED" : "REJECTED";
    const [m] = await db
      .update(profileMedia)
      .set({ approvalStatus: status })
      .where(eq(profileMedia.id, body.mediaId))
      .returning();
    if (!m) return NextResponse.json({ ok: false, error: "Media item not found." }, { status: 404 });

    if (m.mediaType === "GOVT_ID" && status === "APPROVED") {
      await db
        .update(profiles)
        .set({ blueShieldVerified: true, updatedAt: new Date() })
        .where(eq(profiles.userId, m.userId));
      await db.insert(notifications).values({
        userId: m.userId,
        kind: "VERIFICATION_APPROVED",
        title: "Government ID Verified · Blue Shield Active",
        body: "Your verified trust badge is now live.",
        href: "/app",
      });
    }
    await writeAuditLog(ctx.user.id, `MEDIA_${status}`, "profile_media", body.mediaId);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "edit_profile" && body.userId && UUID_RE.test(body.userId)) {
    const cleanComm =
      typeof body.communitySlug === "string" && body.communitySlug.trim()
        ? COMMUNITY_CANONICAL_MAP[body.communitySlug.toLowerCase().trim()] ??
          body.communitySlug.toLowerCase().trim().replace(/[^a-z0-9-]+/g, "-")
        : undefined;
    const cleanCity =
      typeof body.citySlug === "string" && body.citySlug.trim()
        ? body.citySlug.toLowerCase().trim().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "")
        : undefined;
    await db
      .update(profiles)
      .set({
        ...(cleanComm ? { communitySlug: cleanComm } : {}),
        ...(cleanCity ? { citySlug: cleanCity } : {}),
        ...(typeof body.ownGotra === "string" ? { ownGotra: body.ownGotra.trim().slice(0, 60) } : {}),
        ...(typeof body.educationDetail === "string" ? { educationDetail: body.educationDetail.trim().slice(0, 120) } : {}),
        ...(typeof body.occupationTitle === "string" ? { occupationTitle: body.occupationTitle.trim().slice(0, 120) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, body.userId));
    await writeAuditLog(ctx.user.id, "PROFILE_EDITED_BY_STAFF", "profiles", body.userId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Invalid moderation action." }, { status: 400 });
}
