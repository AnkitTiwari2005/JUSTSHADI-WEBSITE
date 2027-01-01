import React from "react";
import { and, eq, or } from "drizzle-orm";
import { interests, photoAccessRequests } from "@justshadi/db";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { isUuid } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { getMemberQuotaSummary, getSingleProfileById } from "@/lib/profile-service";
import { reserveProfileView } from "@/lib/profile-views";
import { ProfileDetailClient } from "@/components/ProfileDetailClient";
import { publicName } from "@justshadi/shared";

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

  // Check the quota and record the view in ONE atomic step (a burst of parallel requests used to slip past the limit).
  if (target && dbReady && ctx && !isStaffViewer && ctx.effectiveUserId !== id && isRealMemberId) {
    let allowed = true;
    try {
      ({ allowed } = await reserveProfileView({
        viewerId: ctx.effectiveUserId,
        viewedId: id,
        viewerName: publicName(ctx.profile?.firstName, ctx.profile?.lastName, "A verified member"),
        dailyLimit: quotas?.dailyViewLimit ?? null,
      }));
    } catch (err) {
      console.error("[profile-view] reserve failed:", err); // never block a profile page because telemetry failed
    }
    if (!allowed) {
      return (
        <ProfileDetailClient
          targetId={id}
          initialProfile={null}
          initialSignedIn={true}
          initialQuotaBanner={`Daily profile view quota (${quotas?.dailyViewLimit}) reached on ${quotas?.planName}. Upgrade to unlock more full profile inspections.`}
          initialInterestState={null}
          initialPhotoReqState={null}
        />
      );
    }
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
