/**
 * DPDP Act 2023 data-subject workflows: right to erasure, right of access (export) and storage limitation.
 *
 * These functions take any Drizzle Postgres database (postgres-js in production, PGlite in tests) so the exact same
 * code path is exercised by the integration tests.
 */
import { and, eq, inArray, lt, or, sql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "./schema.ts";

type AnyDb = PgDatabase<any, typeof schema>;

const {
  auditLogs,
  chatThreads,
  consultationBookings,
  crmLeads,
  dpdpConsents,
  familyDelegates,
  gstInvoices,
  interests,
  mediaBlobs,
  memberNotes,
  notifications,
  otpVerifications,
  partnerPreferences,
  photoAccessRequests,
  profileMedia,
  profilePrompts,
  profileViews,
  profiles,
  pushTokens,
  razorpayOrders,
  savedKundlis,
  sessions,
  shortlists,
  subscriptions,
  swipes,
  userBlocks,
  users,
  webhookEvents,
} = schema;

export type ErasureResult =
  | { ok: true; mediaDeleted: number }
  | { ok: false; reason: "not_found" | "not_a_member" | "already_erased" };

/**
 * Erases everything personal about a MEMBER in ONE transaction (all or nothing).
 *
 * Deleted: profile, preferences, photos/ID documents (including the encrypted blobs), prompts, kundlis, swipes,
 * shortlists, interests, chats, photo requests, views, blocks made by/against the member, notifications, push tokens,
 * sessions, OTP rows, family links, leads and consultation contact details.
 *
 * Deliberately retained (legal basis: DPDP s.7 / s.8(7) – legal obligation & legitimate use):
 *  - payment orders, subscriptions and GST invoices (GST/Companies Act retention, 6–8 years) – the row keeps no
 *    contact data once the user row is anonymised;
 *  - audit logs (security evidence) and consent records (proof that consent was given and withdrawn);
 *  - safety reports filed against the account (trust & safety), keyed to the anonymised user id only.
 */
export async function eraseMemberAccount(db: AnyDb, userId: string): Promise<ErasureResult> {
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update").limit(1);
    if (!user) return { ok: false as const, reason: "not_found" as const };
    if (user.role !== "MEMBER" && user.role !== "PARENT_DELEGATE") return { ok: false as const, reason: "not_a_member" as const };
    if (user.phoneE164.startsWith("del-")) return { ok: false as const, reason: "already_erased" as const };

    const media = await tx.select().from(profileMedia).where(eq(profileMedia.userId, userId));
    const keys = new Set<string>();
    for (const m of media) {
      if (m.storageKeyOriginal && !m.storageKeyOriginal.startsWith("/images/")) keys.add(m.storageKeyOriginal);
      if (m.storageKeyWatermarked && !m.storageKeyWatermarked.startsWith("/images/")) keys.add(m.storageKeyWatermarked);
    }
    if (keys.size > 0) await tx.delete(mediaBlobs).where(inArray(mediaBlobs.mediaKey, [...keys]));
    await tx.delete(profileMedia).where(eq(profileMedia.userId, userId));

    await tx.delete(profilePrompts).where(eq(profilePrompts.userId, userId));
    await tx.delete(memberNotes).where(eq(memberNotes.userId, userId));
    await tx.delete(savedKundlis).where(eq(savedKundlis.userId, userId));
    await tx.delete(partnerPreferences).where(eq(partnerPreferences.userId, userId));
    await tx.delete(swipes).where(or(eq(swipes.actorId, userId), eq(swipes.targetId, userId)));
    await tx.delete(shortlists).where(or(eq(shortlists.userId, userId), eq(shortlists.targetId, userId)));
    await tx.delete(interests).where(or(eq(interests.senderId, userId), eq(interests.receiverId, userId)));
    await tx.delete(profileViews).where(or(eq(profileViews.viewerId, userId), eq(profileViews.viewedId, userId)));
    await tx
      .delete(photoAccessRequests)
      .where(or(eq(photoAccessRequests.requesterId, userId), eq(photoAccessRequests.ownerId, userId)));
    await tx.delete(chatThreads).where(or(eq(chatThreads.userAId, userId), eq(chatThreads.userBId, userId))); // cascades messages
    await tx.delete(userBlocks).where(or(eq(userBlocks.blockerId, userId), eq(userBlocks.blockedId, userId)));
    await tx
      .delete(familyDelegates)
      .where(or(eq(familyDelegates.primaryUserId, userId), eq(familyDelegates.delegateUserId, userId)));
    await tx.delete(notifications).where(eq(notifications.userId, userId));
    await tx.delete(pushTokens).where(eq(pushTokens.userId, userId));
    await tx.delete(sessions).where(eq(sessions.userId, userId));

    const otpTargets = [user.phoneE164, ...(user.email ? [user.email] : [])];
    await tx.delete(otpVerifications).where(inArray(otpVerifications.target, otpTargets));
    const leadMatches = [eq(crmLeads.mobile, user.phoneE164), ...(user.email ? [eq(crmLeads.email, user.email)] : [])];
    await tx.delete(crmLeads).where(or(...leadMatches));

    // Consultation bookings: free the slot and strip contact details, keep the (anonymous) payment linkage.
    await tx
      .update(consultationBookings)
      .set({
        name: "Deleted",
        mobile: "erased",
        email: null,
        city: null,
        notes: null,
        kundliSummary: null,
        status: sql`CASE WHEN ${consultationBookings.status} = 'RESERVED' THEN 'CANCELLED' ELSE ${consultationBookings.status} END`,
      })
      .where(eq(consultationBookings.userId, userId));

    await tx
      .update(users)
      .set({
        accountStatus: "DELETION_PENDING",
        phoneE164: `del-${userId.slice(0, 12)}`,
        email: null,
        passwordHash: null,
        activationTokenHash: null,
        activationExpiresAt: null,
        phoneVerifiedAt: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    await tx
      .update(profiles)
      .set({
        isPaused: true,
        firstName: "Deleted",
        lastName: "Member",
        dob: "1970-01-01",
        subCaste: null,
        ownGotra: null,
        maternalGotra: null,
        grandmotherGotra: null,
        heightCm: null,
        weightKg: null,
        bodyType: null,
        complexion: null,
        bloodGroup: null,
        healthNotes: null,
        motherTongue: null,
        spokenLanguages: [],
        stateSlug: null,
        nativeCity: null,
        nriResidencyStatus: null,
        educationTier: null,
        educationDetail: null,
        college: null,
        professionSector: null,
        occupationTitle: null,
        employerName: null,
        incomeBracketPersonal: null,
        incomeBracketFamily: null,
        hobbies: [],
        fatherOccupation: null,
        motherOccupation: null,
        siblingsSummary: null,
        birthTime: null,
        birthPlace: null,
        birthLat: null,
        birthLng: null,
        birthTz: null,
        rashi: null,
        nakshatra: null,
        charan: null,
        gan: null,
        nadi: null,
        matchDnaVector: [],
        bioShort: null,
        boostedUntil: null,
        blueShieldVerified: false,
        officeBiodataVerified: false,
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, userId));

    await tx.insert(auditLogs).values({
      actorUserId: userId,
      action: "DPDP_SELF_ERASURE",
      targetTable: "users",
      targetId: userId,
      metadata: { mediaDeleted: keys.size },
    });
    return { ok: true as const, mediaDeleted: keys.size };
  });
}

/**
 * DPDP s.11 right of access: everything we hold about the member, as plain JSON. Other members' personal data is
 * never included (counter-parties appear only as opaque ids). Secrets (password hash, token hashes) are excluded.
 */
export async function buildMemberDataExport(db: AnyDb, userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return null;
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  const [preferences] = await db.select().from(partnerPreferences).where(eq(partnerPreferences.userId, userId)).limit(1);
  const [
    prompts,
    media,
    kundlis,
    sentSwipes,
    myShortlist,
    interestRows,
    views,
    photoReqs,
    blocks,
    delegates,
    subs,
    orders,
    invoices,
    consents,
    notifs,
    devices,
    consultations,
  ] = await Promise.all([
    db.select().from(profilePrompts).where(eq(profilePrompts.userId, userId)),
    db.select().from(profileMedia).where(eq(profileMedia.userId, userId)),
    db.select().from(savedKundlis).where(eq(savedKundlis.userId, userId)),
    db.select().from(swipes).where(eq(swipes.actorId, userId)),
    db.select().from(shortlists).where(eq(shortlists.userId, userId)),
    db.select().from(interests).where(or(eq(interests.senderId, userId), eq(interests.receiverId, userId))),
    db.select().from(profileViews).where(or(eq(profileViews.viewerId, userId), eq(profileViews.viewedId, userId))),
    db
      .select()
      .from(photoAccessRequests)
      .where(or(eq(photoAccessRequests.requesterId, userId), eq(photoAccessRequests.ownerId, userId))),
    db.select().from(userBlocks).where(eq(userBlocks.blockerId, userId)),
    db
      .select()
      .from(familyDelegates)
      .where(or(eq(familyDelegates.primaryUserId, userId), eq(familyDelegates.delegateUserId, userId))),
    db.select().from(subscriptions).where(eq(subscriptions.userId, userId)),
    db.select().from(razorpayOrders).where(eq(razorpayOrders.userId, userId)),
    db.select().from(gstInvoices).where(eq(gstInvoices.userId, userId)),
    db.select().from(dpdpConsents).where(eq(dpdpConsents.userId, userId)),
    db.select().from(notifications).where(eq(notifications.userId, userId)),
    db.select({ platform: pushTokens.platform, updatedAt: pushTokens.updatedAt }).from(pushTokens).where(eq(pushTokens.userId, userId)),
    db.select().from(consultationBookings).where(eq(consultationBookings.userId, userId)),
  ]);

  const threads = await db
    .select({ id: chatThreads.id })
    .from(chatThreads)
    .where(or(eq(chatThreads.userAId, userId), eq(chatThreads.userBId, userId)));
  const myMessages =
    threads.length === 0
      ? []
      : await db
          .select({ threadId: schema.chatMessages.threadId, body: schema.chatMessages.body, createdAt: schema.chatMessages.createdAt })
          .from(schema.chatMessages)
          .where(and(inArray(schema.chatMessages.threadId, threads.map((t) => t.id)), eq(schema.chatMessages.senderId, userId)));

  return {
    exportedAt: new Date().toISOString(),
    format: "justshadi-data-export/1",
    account: {
      id: user.id,
      memberCode: user.memberCode,
      role: user.role,
      accountStatus: user.accountStatus,
      mobile: user.phoneE164,
      email: user.email,
      phoneVerifiedAt: user.phoneVerifiedAt,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
    },
    profile: profile ?? null,
    partnerPreferences: preferences ?? null,
    profilePrompts: prompts,
    media: media.map((m) => ({
      id: m.id,
      mediaType: m.mediaType,
      visibility: m.visibility,
      approvalStatus: m.approvalStatus,
      isPrimary: m.isPrimary,
      createdAt: m.createdAt,
    })),
    savedKundlis: kundlis,
    activity: {
      swipes: sentSwipes.map((s) => ({ targetId: s.targetId, action: s.action, note: s.note, isUndone: s.isUndone, createdAt: s.createdAt })),
      shortlist: myShortlist.map((s) => ({ targetId: s.targetId, createdAt: s.createdAt })),
      interests: interestRows.map((i) => ({
        direction: i.senderId === userId ? "sent" : "received",
        counterpartyId: i.senderId === userId ? i.receiverId : i.senderId,
        status: i.status,
        message: i.senderId === userId ? i.message : null,
        createdAt: i.createdAt,
        respondedAt: i.respondedAt,
      })),
      profileViews: views.map((v) => ({
        direction: v.viewerId === userId ? "viewed_by_you" : "viewed_you",
        counterpartyId: v.viewerId === userId ? v.viewedId : v.viewerId,
        at: v.viewedAt,
      })),
      photoAccessRequests: photoReqs.map((p) => ({
        direction: p.requesterId === userId ? "requested_by_you" : "requested_from_you",
        counterpartyId: p.requesterId === userId ? p.ownerId : p.requesterId,
        status: p.status,
        createdAt: p.createdAt,
      })),
      blocksCreated: blocks.map((b) => ({ blockedId: b.blockedId, createdAt: b.createdAt })),
      messagesSentByYou: myMessages,
    },
    familyDelegates: delegates.map((d) => ({
      role: d.primaryUserId === userId ? "you_are_primary" : "you_are_delegate",
      otherUserId: d.primaryUserId === userId ? d.delegateUserId : d.primaryUserId,
      relationship: d.relationship,
      permissions: d.permissions,
    })),
    billing: {
      subscriptions: subs,
      orders: orders.map((o) => ({ ...o, razorpayPaymentId: o.razorpayPaymentId })),
      invoices,
    },
    consultations: consultations.map((c) => ({ ...c })),
    consents,
    notifications: notifs,
    devices,
    retentionNotice:
      "Payment, invoice and audit records are retained for the period required by Indian tax and company law even after erasure.",
  };
}

export type RetentionReport = {
  otpDeleted: number;
  sessionsDeleted: number;
  webhookEventsDeleted: number;
  notificationsDeleted: number;
  unpaidConsultationsReleased: number;
};

/**
 * Storage-limitation housekeeping. Safe to run as often as you like (idempotent) – intended for a daily cron.
 * Audit logs and invoices are intentionally NOT touched here.
 */
export async function runRetentionCleanup(db: AnyDb, now: Date = new Date()): Promise<RetentionReport> {
  const day = 24 * 60 * 60 * 1000;
  const ago = (days: number) => new Date(now.getTime() - days * day);

  const otp = await db
    .delete(otpVerifications)
    .where(lt(otpVerifications.expiresAt, ago(1)))
    .returning({ id: otpVerifications.id });
  const sess = await db
    .delete(sessions)
    .where(or(lt(sessions.expiresAt, ago(7)), and(sql`${sessions.revokedAt} IS NOT NULL`, lt(sessions.revokedAt, ago(30)))))
    .returning({ id: sessions.id });
  const hooks = await db.delete(webhookEvents).where(lt(webhookEvents.receivedAt, ago(90))).returning({ id: webhookEvents.eventId });
  const notifs = await db
    .delete(notifications)
    .where(and(sql`${notifications.readAt} IS NOT NULL`, lt(notifications.createdAt, ago(180))))
    .returning({ id: notifications.id });
  // Payment orders are NEVER expired here: a customer may legitimately pay late and must still be fulfilled.
  // An unpaid priority-token hold older than 24h is abandoned for reporting purposes (slots are also released lazily
  // after 30 minutes by the booking endpoint).
  const released = await db
    .update(consultationBookings)
    .set({ status: "CANCELLED" })
    .where(
      and(
        eq(consultationBookings.status, "RESERVED"),
        eq(consultationBookings.wantsPriorityToken, true),
        eq(consultationBookings.priorityStatus, "PENDING"),
        lt(consultationBookings.createdAt, ago(1))
      )
    )
    .returning({ id: consultationBookings.id });

  return {
    otpDeleted: otp.length,
    sessionsDeleted: sess.length,
    webhookEventsDeleted: hooks.length,
    notificationsDeleted: notifs.length,
    unpaidConsultationsReleased: released.length,
  };
}
