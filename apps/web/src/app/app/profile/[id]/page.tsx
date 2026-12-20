import React from "react";
import { after } from "next/server";
import { and, count, eq, gte, or } from "drizzle-orm";
import { interests, notifications, photoAccessRequests, profileViews } from "@justshadi/db";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { isUuid } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { getMemberQuotaSummary, getSingleProfileById } from "@/lib/profile-service";
import { ProfileDetailClient } from "@/components/ProfileDetailClient";

export const dynamic = "force-dynamic";

export default async function FullProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getSessionContext();
  const isStaffViewer = Boolean(ctx && isStaffRole(ctx.user.role));
  const viewerId = isStaffViewer ? null : (ctx?.effectiveUserId ?? null);

  // Query single target profile directly + member states in parallel (never scans entire directory)
  const dbReady = Boolean(ctx && !isStaffViewer && hasDatabase());
  // Must be a real UUID: a non-UUID id used to reach the interest/photo-request queries and crash Postgres (M-37).
  const isRealMemberId = isUuid(id);

  const [target, quotas, intRows, pReqRows] = await Promise.all([
    getSingleProfileById(id, viewerId),
    dbReady && ctx ? getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode) : Promise.resolve(null),
    dbReady && ctx && isRealMemberId
      ? getDb()
          .select()
          .from(interests)
          .where(
            or(
              and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, id)),
              and(eq(interests.senderId, id), eq(interests.receiverId, ctx.effectiveUserId))
            )
          )
          .limit(1)
      : Promise.resolve([]),
    dbReady && ctx && isRealMemberId
      ? getDb()
          .select()
          .from(photoAccessRequests)
          .where(and(eq(photoAccessRequests.requesterId, ctx.effectiveUserId), eq(photoAccessRequests.ownerId, id)))
          .limit(1)
      : Promise.resolve([]),
  ]);

  if (ctx && !isStaffViewer && quotas && ctx.effectiveUserId !== id && quotas.dailyViewLimit && quotas.viewsUsedToday >= quotas.dailyViewLimit) {
    return (
      <ProfileDetailClient
        targetId={id}
        initialProfile={null}
        initialSignedIn={true}
        initialQuotaBanner={`Daily profile view quota (${quotas.dailyViewLimit}) reached on ${quotas.planName}. Upgrade to unlock more full profile inspections.`}
        initialInterestState={null}
        initialPhotoReqState={null}
      />
    );
  }

  // Record view telemetry after streaming response so SSR latency stays fast
  if (target && dbReady && ctx && !isStaffViewer && ctx.effectiveUserId !== id && isRealMemberId) {
    const viewerFirstName = ctx.profile?.firstName ?? "A verified member";
    const viewerUid = ctx.effectiveUserId;
    after(async () => {
      try {
        const db = getDb();
        const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
        const [recentView] = await db
          .select({ value: count() })
          .from(profileViews)
          .where(and(eq(profileViews.viewerId, viewerUid), eq(profileViews.viewedId, id), gte(profileViews.viewedAt, hourAgo)));

        if (Number(recentView?.value ?? 0) === 0) {
          await db.insert(profileViews).values({ viewerId: viewerUid, viewedId: id });
          await db.insert(notifications).values({
            userId: id,
            kind: "PROFILE_VIEW",
            title: `${viewerFirstName} viewed your profile`,
            body: "Open Who Viewed You or Matches to inspect compatibility.",
            href: `/app/profile/${viewerUid}`,
          });
        }
      } catch (err) {
        console.error("[profile-view] telemetry failed:", err);
      }
    });
  }

  return (
    <ProfileDetailClient
      targetId={id}
      initialProfile={target}
      initialSignedIn={Boolean(ctx) && !isStaffViewer}
      isStaffViewer={isStaffViewer}
      initialQuotaBanner=""
      initialInterestState={intRows[0]?.status ?? null}
      initialPhotoReqState={pReqRows[0]?.status ?? null}
    />
  );
}
