import { NextResponse, after } from "next/server";
import { and, count, eq, gte, or } from "drizzle-orm";
import { interests, notifications, photoAccessRequests, profileViews } from "@justshadi/db";
import { getSessionContext } from "@/lib/auth";
import { forbidStaff, isUuid } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { getMemberQuotaSummary, getSingleProfileById } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";

async function handleGET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const ctx = await getSessionContext(req);
  // Full profiles are members-only (C-2). Guests only ever see the teaser cards from the list endpoint.
  if (!ctx) {
    return NextResponse.json({ ok: false, error: "Please sign in to view full profiles." }, { status: 401 });
  }
  const viewerId = ctx?.effectiveUserId ?? null;
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  const dbReady = Boolean(ctx && hasDatabase());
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

  if (!target) {
    return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
  }

  if (ctx && quotas && ctx.effectiveUserId !== id && quotas.dailyViewLimit && quotas.viewsUsedToday >= quotas.dailyViewLimit) {
    return NextResponse.json(
      {
        ok: false,
        quotaExceeded: true,
        planName: quotas.planName,
        dailyViewLimit: quotas.dailyViewLimit,
        error: `Daily profile view quota (${quotas.dailyViewLimit}) reached on ${quotas.planName}. Upgrade to unlock more full profile inspections.`,
      },
      { status: 402 }
    );
  }

  if (dbReady && ctx && ctx.effectiveUserId !== id && isRealMemberId) {
    const viewerUid = ctx.effectiveUserId;
    const viewerFirstName = ctx.profile?.firstName ?? "A verified member";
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
        // Non-fatal, but never silent: a broken view log hides "who viewed you" regressions.
        console.error("[profile-view] telemetry failed:", err);
      }
    });
  }

  const intRow = intRows[0] ?? null;
  const pReq = pReqRows[0] ?? null;

  return NextResponse.json({
    ok: true,
    profile: target,
    signedIn: Boolean(ctx),
    quotaExceeded: false,
    interestState: intRow?.status ?? null,
    interestId: intRow?.id ?? null,
    photoRequestState: pReq?.status ?? null,
  });
}

export const GET = safeRoute(handleGET);
