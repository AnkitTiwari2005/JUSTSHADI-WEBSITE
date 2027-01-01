import { NextResponse } from "next/server";
import { and, count, desc, eq, ilike, inArray, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { notifications, profileMedia, profiles, users } from "@justshadi/db";
import { COMMUNITY_CANONICAL_MAP } from "@justshadi/shared";
import { getSessionContext, isBillingOrRmRole, isStaffRole, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { dispatchExpoPushForUser } from "@/lib/push-sender";
import { likePattern, pageWindow } from "@/lib/studio-server";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, profiles: [], pendingMedia: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const canSeeIds = isBillingOrRmRole(ctx.user.role);
  const sp = new URL(req.url).searchParams;
  const statusParam = (sp.get("status") ?? "").toUpperCase();
  const typeParam = (sp.get("type") ?? "").toUpperCase();
  const shieldFilter = (sp.get("shield") ?? "pending").toLowerCase();
  const shieldQuery = (sp.get("q") ?? "").trim().slice(0, 60);

  const profConds: SQL[] = [inArray(users.role, ["MEMBER", "PARENT_DELEGATE"])];
  if (shieldFilter === "pending") {
    profConds.push(eq(profiles.blueShieldVerified, false));
  } else if (shieldFilter === "verified") {
    profConds.push(eq(profiles.blueShieldVerified, true));
  } else if (shieldFilter === "id_uploaded" && canSeeIds) {
    // Who has sent an identity document is itself restricted, so this filter does nothing for moderators.
    profConds.push(
      sql`EXISTS (SELECT 1 FROM ${profileMedia} pm WHERE pm.user_id = ${profiles.userId} AND pm.media_type = 'GOVT_ID')`
    );
  }
  if (shieldQuery) {
    const pattern = likePattern(shieldQuery);
    profConds.push(
      or(
        ilike(users.memberCode, pattern),
        ilike(profiles.firstName, pattern),
        ilike(profiles.lastName, pattern),
        ilike(profiles.citySlug, pattern),
        ilike(profiles.ownGotra, pattern)
      )!
    );
  }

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
      officeBiodataVerified: profiles.officeBiodataVerified,
      accountStatus: users.accountStatus,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(and(...profConds))
    .orderBy(
      ...(canSeeIds
        ? [sql`EXISTS (SELECT 1 FROM ${profileMedia} pm WHERE pm.user_id = ${profiles.userId} AND pm.media_type = 'GOVT_ID' AND pm.approval_status = 'PENDING') DESC`]
        : []),
      profiles.blueShieldVerified,
      desc(profiles.createdAt)
    )
    .limit(80);

  const govtIdMap = new Map<string, string>();
  if (canSeeIds && profRows.length > 0) {
    const idRows = await db
      .select({ userId: profileMedia.userId, approvalStatus: profileMedia.approvalStatus })
      .from(profileMedia)
      .where(and(inArray(profileMedia.userId, profRows.map((p) => p.userId)), eq(profileMedia.mediaType, "GOVT_ID")));
    for (const r of idRows) {
      if (!govtIdMap.has(r.userId) || r.approvalStatus === "PENDING") {
        govtIdMap.set(r.userId, r.approvalStatus);
      }
    }
  }

  const { page, pageSize, offset } = pageWindow(sp, 60, 100);
  const visible = canSeeIds ? undefined : ne(profileMedia.mediaType, "GOVT_ID");
  const conds = [
    visible,
    statusParam === "PENDING" || statusParam === "APPROVED" || statusParam === "REJECTED" ? eq(profileMedia.approvalStatus, statusParam) : undefined,
    typeParam === "PHOTO" || typeParam === "VIDEO_60S" || typeParam === "GOVT_ID" ? eq(profileMedia.mediaType, typeParam) : undefined,
  ].filter((c): c is NonNullable<typeof c> => Boolean(c));
  const where = conds.length ? and(...conds) : undefined;

  const [mediaRows, [mediaTotal], countRows] = await Promise.all([
    db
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
      .where(where)
      // Pending items come first, oldest first: members wait on this queue, so a busy day must not starve earlier uploads.
      // Already-reviewed items follow, newest first.
      .orderBy(
        sql`(${profileMedia.approvalStatus} = 'PENDING') DESC`,
        sql`CASE WHEN ${profileMedia.approvalStatus} = 'PENDING' THEN ${profileMedia.createdAt} END ASC`,
        desc(profileMedia.createdAt)
      )
      .limit(pageSize)
      .offset(offset),
    db.select({ value: count() }).from(profileMedia).where(where),
    db
      .select({ status: profileMedia.approvalStatus, n: count() })
      .from(profileMedia)
      .where(visible)
      .groupBy(profileMedia.approvalStatus),
  ]);

  return NextResponse.json({
    ok: true,
    profiles: profRows.map((p) => ({
      ...p,
      govtIdStatus: govtIdMap.get(p.userId) ?? null,
    })),
    mediaQueue: mediaRows.map((m) => ({
      ...m,
      previewUrl: `/api/media/${m.id}`,
    })),
    total: Number(mediaTotal?.value ?? 0),
    page,
    pageSize,
    counts: Object.fromEntries(countRows.map((c) => [c.status, Number(c.n)])),
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    action?: "approve_blue_shield" | "approve_media" | "reject_media" | "edit_profile";
    userId?: string;
    mediaId?: string;
    reason?: string;
    communitySlug?: string;
    citySlug?: string;
    ownGotra?: string;
    educationDetail?: string;
    occupationTitle?: string;
  }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const db = getDb();

  // Identity verification (the Blue-Shield trust badge) is performed by RMs / Super Admins only: a moderator reviewing photos
  // must not be able to hand out the badge without ID evidence.
  const canVerifyIdentity = isBillingOrRmRole(ctx.user.role);

  if (body.action === "approve_blue_shield" && body.userId && UUID_RE.test(body.userId)) {
    if (!canVerifyIdentity) {
      return NextResponse.json({ ok: false, error: "Only an RM or Super Admin can grant Blue-Shield verification." }, { status: 403 });
    }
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
    await dispatchExpoPushForUser(db, body.userId, {
      title: "Blue-Shield ID Verification Approved",
      body: "Your profile now displays the verified Blue-Shield badge across Search and Swipe.",
      data: { kind: "VERIFICATION_APPROVED", href: `/app/profile/${body.userId}` },
    });
    invalidateDirectoryCache();
    await writeAuditLogStrict(ctx.user.id, "BLUE_SHIELD_APPROVED", "profiles", body.userId);
    return NextResponse.json({ ok: true });
  }

  if ((body.action === "approve_media" || body.action === "reject_media") && body.mediaId && UUID_RE.test(body.mediaId)) {
    const status = body.action === "approve_media" ? "APPROVED" : "REJECTED";
    const [existingMedia] = await db.select({ mediaType: profileMedia.mediaType }).from(profileMedia).where(eq(profileMedia.id, body.mediaId)).limit(1);
    if (!existingMedia) return NextResponse.json({ ok: false, error: "Media item not found." }, { status: 404 });
    if (existingMedia.mediaType === "GOVT_ID" && !canVerifyIdentity) {
      return NextResponse.json({ ok: false, error: "Only an RM or Super Admin can review identity documents." }, { status: 403 });
    }
    const [m] = await db
      .update(profileMedia)
      .set({ approvalStatus: status })
      .where(eq(profileMedia.id, body.mediaId))
      .returning();
    if (!m) return NextResponse.json({ ok: false, error: "Media item not found." }, { status: 404 });

    // The member asked for this to be their main portrait: now that it is visible, retire the previous one. A newer
    // upload that is still waiting keeps its flag, so it takes over when it is approved in turn.
    if (status === "APPROVED" && m.mediaType === "PHOTO" && m.isPrimary) {
      await db
        .update(profileMedia)
        .set({ isPrimary: false })
        .where(
          and(
            eq(profileMedia.userId, m.userId),
            eq(profileMedia.mediaType, "PHOTO"),
            ne(profileMedia.id, m.id),
            or(eq(profileMedia.approvalStatus, "APPROVED"), lt(profileMedia.createdAt, m.createdAt))
          )
        );
    }

    if (status === "APPROVED" && m.mediaType !== "GOVT_ID") {
      const title = m.mediaType === "VIDEO_60S" ? "Profile video approved" : "Profile photo approved";
      const msgBody = "Your profile media has passed moderation and is now live for approved viewers.";
      await db.insert(notifications).values({
        userId: m.userId,
        kind: "MEDIA_APPROVED",
        title,
        body: msgBody,
        href: "/app/profile",
      });
      await dispatchExpoPushForUser(db, m.userId, {
        title,
        body: msgBody,
        data: { kind: "MEDIA_APPROVED", href: "/app/profile" },
      });
    }

    if (status === "REJECTED") {
      const why = typeof body.reason === "string" ? body.reason.trim().slice(0, 200) : "";
      const rejTitle = m.mediaType === "GOVT_ID" ? "Your ID document could not be accepted" : "A photo you uploaded was not approved";
      const rejBody = why
        ? `Reason: ${why}. Please upload a clearer item from your profile.`
        : "It did not meet our guidelines. Please upload a clear, recent item from your profile.";
      await db.insert(notifications).values({
        userId: m.userId,
        kind: "MEDIA_REJECTED",
        title: rejTitle,
        body: rejBody,
        href: "/app",
      });
      await dispatchExpoPushForUser(db, m.userId, {
        title: rejTitle,
        body: rejBody,
        data: { kind: "MEDIA_REJECTED", href: "/app" },
      });
    }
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
      await dispatchExpoPushForUser(db, m.userId, {
        title: "Government ID Verified · Blue Shield Active",
        body: "Your verified trust badge is now live.",
        data: { kind: "VERIFICATION_APPROVED", href: "/app" },
      });
    }
    invalidateDirectoryCache();
    await writeAuditLogStrict(ctx.user.id, `MEDIA_${status}`, "profile_media", body.mediaId, { mediaType: m.mediaType });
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
    // Staff edits apply to member profiles only (never to staff accounts), and the audit row records what changed.
    const [editTarget] = await db
      .select({ role: users.role })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profiles.userId, body.userId))
      .limit(1);
    if (!editTarget) return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
    if (editTarget.role !== "MEMBER" && editTarget.role !== "PARENT_DELEGATE") {
      return NextResponse.json({ ok: false, error: "Only member profiles can be edited here." }, { status: 403 });
    }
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
    invalidateDirectoryCache();
    await writeAuditLogStrict(ctx.user.id, "PROFILE_EDITED_BY_STAFF", "profiles", body.userId, {
      fields: ["communitySlug", "citySlug", "ownGotra", "educationDetail", "occupationTitle"].filter(
        (k) => typeof (body as Record<string, unknown>)[k] === "string"
      ),
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Invalid moderation action." }, { status: 400 });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
