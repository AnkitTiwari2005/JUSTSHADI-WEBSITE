import { NextResponse } from "next/server";
import { and, desc, eq, or } from "drizzle-orm";
import {
  familyDelegates,
  mediaBlobs,
  notifications,
  profileMedia,
  profilePrompts,
  profiles,
  profileViews,
  savedKundlis,
  users,
} from "@justshadi/db";
import { clearSessionCookies, getSessionContext, readJsonBody, revokeAllUserSessions, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { getMemberQuotaSummary } from "@/lib/profile-service";

export async function GET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const quotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);
  const prompts = await db.select().from(profilePrompts).where(eq(profilePrompts.userId, ctx.effectiveUserId));
  const media = await db.select().from(profileMedia).where(eq(profileMedia.userId, ctx.effectiveUserId));
  const kundlis = await db
    .select()
    .from(savedKundlis)
    .where(eq(savedKundlis.userId, ctx.effectiveUserId))
    .orderBy(desc(savedKundlis.createdAt));
  const notifs = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, ctx.user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(20);

  // Who Viewed You (for Gold/Platinum or FREE_PROMO; otherwise returns count only)
  const canSeeViewers =
    quotas.pricingMode === "FREE_PROMO" || ctx.activePlanCode === "GOLD" || ctx.activePlanCode === "PLATINUM" || ctx.activePlanCode === "ELITE";
  const viewRows = await db
    .select({
      viewerId: profileViews.viewerId,
      viewedAt: profileViews.viewedAt,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
      citySlug: profiles.citySlug,
      communitySlug: profiles.communitySlug,
    })
    .from(profileViews)
    .innerJoin(profiles, eq(profileViews.viewerId, profiles.userId))
    .where(eq(profileViews.viewedId, ctx.effectiveUserId))
    .orderBy(desc(profileViews.viewedAt))
    .limit(15);

  // Family Mode accounts this user can manage as delegate
  const delegatingFor = await db
    .select({
      primaryUserId: familyDelegates.primaryUserId,
      relationship: familyDelegates.relationship,
      permissions: familyDelegates.permissions,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
    })
    .from(familyDelegates)
    .innerJoin(profiles, eq(familyDelegates.primaryUserId, profiles.userId))
    .where(eq(familyDelegates.delegateUserId, ctx.user.id));

  return NextResponse.json({
    ok: true,
    user: {
      id: ctx.user.id,
      role: ctx.user.role,
      mobile: ctx.user.phoneE164,
      email: ctx.user.email,
      accountStatus: ctx.user.accountStatus,
      phoneVerified: ctx.phoneVerified,
    },
    actingAsDelegate: ctx.actingAsDelegate,
    delegatingFor: delegatingFor.map((d) => ({
      primaryUserId: d.primaryUserId,
      relationship: d.relationship,
      permissions: d.permissions,
      displayName: `${d.firstName} ${d.lastName[0] ?? ""}.`,
    })),
    profile: ctx.profile,
    preferences: ctx.preferences,
    prompts,
    media: media.map((m) => ({
      id: m.id,
      mediaType: m.mediaType,
      visibility: m.visibility,
      approvalStatus: m.approvalStatus,
      isPrimary: m.isPrimary,
      url: m.storageKeyWatermarked?.startsWith("/images/") ? m.storageKeyWatermarked : `/api/media/${m.id}`,
    })),
    quotas,
    savedKundlis: kundlis,
    notifications: notifs,
    whoViewedCount: viewRows.length,
    whoViewedYou: canSeeViewers
      ? viewRows.map((v) => ({
          userId: v.viewerId,
          displayName: `${v.firstName} ${v.lastName[0] ?? ""}.`,
          citySlug: v.citySlug,
          communitySlug: v.communitySlug,
          viewedAt: v.viewedAt.toISOString(),
        }))
      : [],
  });
}

export async function PATCH(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const body = await readJsonBody<{
    action?: "update_privacy" | "pause_toggle" | "delete_account" | "mark_notifications_read";
    hideEmployerPublicly?: boolean;
    photoVisibility?: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
    isPaused?: boolean;
    bioShort?: string;
    confirmDelete?: string;
  }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });

  const db = getDb();

  if (body.action === "mark_notifications_read") {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(eq(notifications.userId, ctx.user.id));
    return NextResponse.json({ ok: true });
  }

  if (body.action === "delete_account") {
    if (ctx.actingAsDelegate) {
      return NextResponse.json({ ok: false, error: "Only the primary account holder may delete this profile." }, { status: 403 });
    }
    if (body.confirmDelete !== "DELETE") {
      return NextResponse.json({ ok: false, error: "Type DELETE to confirm permanent account erasure." }, { status: 422 });
    }

    const existingMedia = await db.select().from(profileMedia).where(eq(profileMedia.userId, ctx.user.id));
    for (const m of existingMedia) {
      await db.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, m.storageKeyOriginal));
      if (m.storageKeyWatermarked && m.storageKeyWatermarked !== m.storageKeyOriginal) {
        await db.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, m.storageKeyWatermarked));
      }
    }
    await db.delete(profileMedia).where(eq(profileMedia.userId, ctx.user.id));
    await db.delete(profilePrompts).where(eq(profilePrompts.userId, ctx.user.id));
    await db.delete(savedKundlis).where(eq(savedKundlis.userId, ctx.user.id));
    await db
      .delete(familyDelegates)
      .where(or(eq(familyDelegates.primaryUserId, ctx.user.id), eq(familyDelegates.delegateUserId, ctx.user.id)));

    await db
      .update(users)
      .set({
        accountStatus: "DELETION_PENDING",
        phoneE164: `del-${ctx.user.id.slice(0, 12)}`,
        email: null,
        passwordHash: null,
        activationTokenHash: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, ctx.user.id));

    await db
      .update(profiles)
      .set({
        isPaused: true,
        firstName: "Deleted",
        lastName: "Member",
        dob: "1970-01-01",
        ownGotra: null,
        maternalGotra: null,
        grandmotherGotra: null,
        fatherOccupation: null,
        motherOccupation: null,
        siblingsSummary: null,
        birthTime: null,
        birthPlace: null,
        birthLat: null,
        birthLng: null,
        educationDetail: null,
        occupationTitle: null,
        employerName: null,
        familyType: null,
        incomeBracketPersonal: null,
        incomeBracketFamily: null,
        bioShort: null,
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, ctx.user.id));

    await revokeAllUserSessions(ctx.user.id);
    await clearSessionCookies();
    await writeAuditLog(ctx.user.id, "DPDP_SELF_ERASURE", "users", ctx.user.id);
    return NextResponse.json({ ok: true, message: "Your account and personal media have been scheduled for erasure and signed out." });
  }

  if (body.action === "pause_toggle" && typeof body.isPaused === "boolean") {
    await db
      .update(profiles)
      .set({ isPaused: body.isPaused, updatedAt: new Date() })
      .where(eq(profiles.userId, ctx.effectiveUserId));
    await db
      .update(users)
      .set({ accountStatus: body.isPaused ? "PAUSED" : "ACTIVE", updatedAt: new Date() })
      .where(eq(users.id, ctx.effectiveUserId));
    await writeAuditLog(ctx.user.id, "PROFILE_PAUSE_TOGGLE", "profiles", ctx.effectiveUserId, { isPaused: body.isPaused });
    return NextResponse.json({ ok: true, isPaused: body.isPaused });
  }

  if (typeof body.hideEmployerPublicly === "boolean" || typeof body.bioShort === "string") {
    await db
      .update(profiles)
      .set({
        ...(typeof body.hideEmployerPublicly === "boolean" ? { hideEmployerPublicly: body.hideEmployerPublicly } : {}),
        ...(typeof body.bioShort === "string" ? { bioShort: body.bioShort.trim().slice(0, 500) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, ctx.effectiveUserId));
  }

  if (
    body.photoVisibility === "ALL_SIGNED_IN" ||
    body.photoVisibility === "ACCEPTED_ONLY" ||
    body.photoVisibility === "ON_REQUEST"
  ) {
    await db
      .update(profileMedia)
      .set({ visibility: body.photoVisibility })
      .where(and(eq(profileMedia.userId, ctx.effectiveUserId), eq(profileMedia.mediaType, "PHOTO")));
  }

  await writeAuditLog(ctx.user.id, "PROFILE_PRIVACY_UPDATED", "profiles", ctx.effectiveUserId);
  return NextResponse.json({ ok: true, message: "Privacy & profile settings saved." });
}
