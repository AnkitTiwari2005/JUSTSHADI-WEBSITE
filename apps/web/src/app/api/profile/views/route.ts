import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { profileViews } from "@justshadi/db";
import { MEMBERSHIP_PLANS } from "@justshadi/shared";
import { getSessionContext } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { forbidStaff } from "@/lib/guards";
import { getDirectoryProfiles, getMemberQuotaSummary } from "@/lib/profile-service";
import { toMemberCard } from "@/lib/profile-cards";
import { safeRoute } from "@/lib/api-safe";

async function handleGET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: true, totalCount: 0, unlocked: false, items: [] });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to see who viewed your profile." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const db = getDb();
  const [quotas, rows] = await Promise.all([
    getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode),
    db
      .select({
        viewerId: profileViews.viewerId,
        viewedAt: profileViews.viewedAt,
      })
      .from(profileViews)
      .where(eq(profileViews.viewedId, ctx.effectiveUserId))
      .orderBy(desc(profileViews.viewedAt))
      .limit(30),
  ]);

  // Deduplicate repeated views by same member keeping the most recent timestamp
  const seen = new Set<string>();
  const uniqueRows: { viewerId: string; viewedAt: Date }[] = [];
  for (const r of rows) {
    if (seen.has(r.viewerId)) continue;
    seen.add(r.viewerId);
    uniqueRows.push(r);
  }

  const planMeta = MEMBERSHIP_PLANS.find((p) => p.code === ctx.activePlanCode);
  const unlocked =
    quotas.pricingMode === "FREE_PROMO" ||
    Boolean(planMeta?.canSeeProfileViews) ||
    ctx.activePlanCode === "ELITE";

  if (!unlocked) {
    return NextResponse.json(
      { ok: true, totalCount: uniqueRows.length, unlocked: false, items: [] },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const directory = uniqueRows.length
    ? await getDirectoryProfiles({ viewerUserId: ctx.effectiveUserId })
    : [];
  const cardById = new Map(directory.map((p) => [p.userId, toMemberCard(p)]));

  const items = uniqueRows
    .map((r) => {
      const card = cardById.get(r.viewerId);
      if (!card) return null;
      return {
        viewerId: r.viewerId,
        viewedAt: r.viewedAt.toISOString(),
        profile: card,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return NextResponse.json(
    { ok: true, totalCount: uniqueRows.length, unlocked: true, items },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export const GET = safeRoute(handleGET);
