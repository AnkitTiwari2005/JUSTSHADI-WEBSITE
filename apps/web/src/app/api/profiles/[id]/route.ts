import { NextResponse } from "next/server";
import { and, count, eq, gte, or } from "drizzle-orm";
import { interests, notifications, photoAccessRequests, profileViews } from "@justshadi/db";
import { getSessionContext } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { getDirectoryProfiles, getMemberQuotaSummary } from "@/lib/profile-service";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const ctx = await getSessionContext(req);
  const all = await getDirectoryProfiles({ viewerUserId: ctx?.effectiveUserId ?? null });
  const target = all.find((p) => p.userId === id);

  if (!target) {
    return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });
  }

  let interestState: string | null = null;
  let interestId: string | null = null;
  let photoRequestState: string | null = null;
  let quotaExceeded = false;

  if (ctx && hasDatabase()) {
    const db = getDb();
    const quotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);

    // Enforce daily view quota in PAID_ACTIVE mode for other members' profiles
    if (ctx.effectiveUserId !== id && quotas.dailyViewLimit && quotas.viewsUsedToday >= quotas.dailyViewLimit) {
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

    if (ctx.effectiveUserId !== id && !id.startsWith("demo-")) {
      const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const [recentView] = await db
        .select({ value: count() })
        .from(profileViews)
        .where(and(eq(profileViews.viewerId, ctx.effectiveUserId), eq(profileViews.viewedId, id), gte(profileViews.viewedAt, hourAgo)));

      if (Number(recentView?.value ?? 0) === 0) {
        await db.insert(profileViews).values({ viewerId: ctx.effectiveUserId, viewedId: id });
        await db.insert(notifications).values({
          userId: id,
          kind: "PROFILE_VIEW",
          title: `${ctx.profile?.firstName ?? "A verified member"} viewed your profile`,
          body: "Open Who Viewed You or Matches to inspect compatibility.",
          href: `/app/profile/${ctx.effectiveUserId}`,
        });
      }
    }

    if (!id.startsWith("demo-")) {
      const [intRow] = await db
        .select()
        .from(interests)
        .where(
          or(
            and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, id)),
            and(eq(interests.senderId, id), eq(interests.receiverId, ctx.effectiveUserId))
          )
        )
        .limit(1);

      if (intRow) {
        interestId = intRow.id;
        interestState = intRow.status;
      }

      const [pReq] = await db
        .select()
        .from(photoAccessRequests)
        .where(and(eq(photoAccessRequests.requesterId, ctx.effectiveUserId), eq(photoAccessRequests.ownerId, id)))
        .limit(1);
      photoRequestState = pReq?.status ?? null;
    }
  }

  return NextResponse.json({
    ok: true,
    profile: target,
    signedIn: Boolean(ctx),
    quotaExceeded,
    interestState,
    interestId,
    photoRequestState,
  });
}
