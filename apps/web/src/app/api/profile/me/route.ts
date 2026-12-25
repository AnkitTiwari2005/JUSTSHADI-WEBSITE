import { NextResponse } from "next/server";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { passwordStrengthIssue } from "@justshadi/shared";
import {
  eraseMemberAccount,
  hashPasswordAsync,
  verifyPasswordAsync,
  familyDelegates,
  notifications,
  profileMedia,
  profilePrompts,
  profiles,
  profileViews,
  savedKundlis,
  sessions,
  users,
} from "@justshadi/db";
import { checkRateLimit, clearSessionCookies, getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { forbidDelegate, forbidStaff, isUuid, jsonError, requireDelegatePermission } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { getMemberQuotaSummary, invalidateDirectoryCache } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";

/** Maximum age of the current sign-in for irreversible actions such as account erasure. */
const RECENT_LOGIN_MS = 30 * 60 * 1000;

async function handleGET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }




  const db = getDb();






  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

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

async function handlePATCH(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;



  const body = await readJsonBody<{
    action?: "update_privacy" | "pause_toggle" | "change_password" | "set_primary_photo" | "delete_account" | "mark_notifications_read";
    hideEmployerPublicly?: boolean;
    photoVisibility?: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
    isPaused?: boolean;
    bioShort?: string;
    confirmDelete?: string;
    mediaId?: string;
    currentPassword?: string;
    newPassword?: string;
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
    if (ctx.user.role !== "MEMBER") {
      return jsonError(403, "Staff accounts cannot be erased here. Ask a Super Admin.");
    }
    if (body.confirmDelete !== "DELETE") {
      return NextResponse.json({ ok: false, error: "Type DELETE to confirm permanent account erasure." }, { status: 422 });
    }
    if (!checkRateLimit(`erase:${ctx.user.id}`, 5, 60 * 60 * 1000)) {
      return jsonError(429, "Too many attempts. Please try again later.");
    }
    // Irreversible action: the sign-in must be recent, so a stolen or forgotten-open session cannot erase the account.
    const [sess] = await db.select({ createdAt: sessions.createdAt }).from(sessions).where(eq(sessions.id, ctx.sessionId)).limit(1);
    if (!sess || Date.now() - sess.createdAt.getTime() > RECENT_LOGIN_MS) {
      return jsonError(401, "For your security, please sign in again, then delete your account.", { code: "REAUTH_REQUIRED" });
    }

    const result = await eraseMemberAccount(db, ctx.user.id);
    if (!result.ok) {
      return jsonError(result.reason === "not_found" ? 404 : 409, "This account could not be erased.");
    }
    invalidateDirectoryCache({ hiddenUserId: ctx.user.id });
    await clearSessionCookies();
    return NextResponse.json({ ok: true, message: "Your account and personal media have been erased and you have been signed out." });
  }

  if (body.action === "change_password") {
    const blocked = forbidDelegate(ctx, "Only the account holder can change the password.") ?? forbidStaff(ctx);
    if (blocked) return blocked;
    if (!checkRateLimit(`pwchange:${ctx.user.id}`, 6, 60 * 60 * 1000)) return jsonError(429, "Too many attempts. Please try again later.");
    const next = typeof body.newPassword === "string" ? body.newPassword : "";
    const issue = passwordStrengthIssue(next, { mobile: ctx.user.phoneE164?.slice(-10) });
    if (issue) return jsonError(422, issue);
    const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, ctx.user.id)).limit(1);
    if (row?.passwordHash) {
      const current = typeof body.currentPassword === "string" ? body.currentPassword : "";
      if (!current || !(await verifyPasswordAsync(current, row.passwordHash))) return jsonError(403, "Your current password is not correct.");
    } else {
      // Accounts without a password yet (mobile OTP only) may set one straight after signing in.
      const [sess] = await db.select({ createdAt: sessions.createdAt }).from(sessions).where(eq(sessions.id, ctx.sessionId)).limit(1);
      if (!sess || Date.now() - sess.createdAt.getTime() > RECENT_LOGIN_MS) {
        return jsonError(401, "For your security, please sign in again, then set a password.", { code: "REAUTH_REQUIRED" });
      }
    }
    await db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash: await hashPasswordAsync(next) }).where(eq(users.id, ctx.user.id));
      await tx.delete(sessions).where(and(eq(sessions.userId, ctx.user.id), ne(sessions.id, ctx.sessionId)));
    });
    await writeAuditLog(ctx.user.id, "PASSWORD_CHANGED", "users", ctx.user.id);
    return NextResponse.json({ ok: true, message: "Password changed. Your other devices have been signed out." });
  }

  if (body.action === "set_primary_photo") {
    const blocked = forbidDelegate(ctx, "Family delegates cannot change profile photos.") ?? forbidStaff(ctx);
    if (blocked) return blocked;
    if (!isUuid(body.mediaId)) return jsonError(400, "Choose a photo.");
    const mine = and(eq(profileMedia.userId, ctx.effectiveUserId), eq(profileMedia.mediaType, "PHOTO"));
    const [photo] = await db.select().from(profileMedia).where(and(mine, eq(profileMedia.id, body.mediaId))).limit(1);
    if (!photo) return jsonError(404, "Photo not found.");
    // Only an approved photo can lead the profile, otherwise members would see no portrait at all.
    if (photo.approvalStatus !== "APPROVED") return jsonError(409, "This photo can be your main photo once our team has approved it.");
    await db.transaction(async (tx) => {
      await tx.update(profileMedia).set({ isPrimary: false }).where(mine);
      await tx.update(profileMedia).set({ isPrimary: true }).where(eq(profileMedia.id, photo.id));
    });
    invalidateDirectoryCache();
    return NextResponse.json({ ok: true, message: "Main photo updated." });
  }

  // Everything below edits the profile owner's data: a family delegate needs the owner's explicit edit permission.
  const denied = requireDelegatePermission(ctx, "canShortlist");
  if (denied) return denied;

  if (body.action === "pause_toggle" && typeof body.isPaused === "boolean") {
    await db
      .update(profiles)
      .set({ isPaused: body.isPaused, updatedAt: new Date() })
      .where(eq(profiles.userId, ctx.effectiveUserId));
    // Only ACTIVE <-> PAUSED may be toggled here; a SUSPENDED / DELETION_PENDING status is never overwritten.
    await db
      .update(users)
      .set({ accountStatus: body.isPaused ? "PAUSED" : "ACTIVE", updatedAt: new Date() })
      .where(and(eq(users.id, ctx.effectiveUserId), inArray(users.accountStatus, ["ACTIVE", "PAUSED"])));
    invalidateDirectoryCache(body.isPaused ? { hiddenUserId: ctx.effectiveUserId } : { shownUserId: ctx.effectiveUserId });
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

  const touched =
    typeof body.hideEmployerPublicly === "boolean" || typeof body.bioShort === "string" || Boolean(body.photoVisibility);
  if (!touched) return jsonError(400, "Unsupported action.");
  invalidateDirectoryCache(
    body.hideEmployerPublicly === true
      ? { employerHiddenUserId: ctx.effectiveUserId }
      : body.hideEmployerPublicly === false
        ? { employerShownUserId: ctx.effectiveUserId }
        : undefined
  );
  await writeAuditLog(ctx.user.id, "PROFILE_PRIVACY_UPDATED", "profiles", ctx.effectiveUserId);
  return NextResponse.json({ ok: true, message: "Privacy & profile settings saved." });
}

export const GET = safeRoute(handleGET);
export const PATCH = safeRoute(handlePATCH);
