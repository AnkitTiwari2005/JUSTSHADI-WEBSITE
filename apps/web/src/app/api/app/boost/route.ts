import { NextResponse } from "next/server";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { auditLogs, profiles } from "@justshadi/db";
import { checkRateLimit, getSessionContext } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { forbidDelegate, forbidStaff, requirePhoneVerified } from "@/lib/guards";
import { getMemberQuotaSummary } from "@/lib/profile-service";
import { utcMonthStart } from "@/lib/time";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  const denied = forbidDelegate(ctx, "Only the primary member can activate a Spotlight Boost.") ?? requirePhoneVerified(ctx);
  if (denied) return denied;
  if (!checkRateLimit(`boost:${ctx.effectiveUserId}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many boost attempts. Please try again later." }, { status: 429 });
  }

  const db = getDb();
  const quotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);
  if (quotas.pricingMode !== "FREE_PROMO" && quotas.monthlyBoosts <= 0) {
    return NextResponse.json({ ok: false, error: "Profile Spotlight Boost is unlocked on Gold & Platinum plans." }, { status: 402 });
  }

  const boostedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const userId = ctx.effectiveUserId;
  const actorId = ctx.user.id;

  // The quota check, the boost and the audit row (which IS the usage ledger) commit together under a per-user advisory lock,
  // so two parallel taps can no longer both pass the "used < limit" check, and a failed audit write can no longer hand out free boosts.
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`boost:${userId}`}))`);
    if (quotas.pricingMode !== "FREE_PROMO") {
      const [usedRow] = await tx
        .select({ value: count() })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.targetId, userId),
            eq(auditLogs.action, "PROFILE_BOOST_ACTIVATED"),
            gte(auditLogs.createdAt, utcMonthStart())
          )
        );
      if (Number(usedRow?.value ?? 0) >= quotas.monthlyBoosts) return { ok: false as const };
    }
    await tx.update(profiles).set({ boostedUntil, updatedAt: new Date() }).where(eq(profiles.userId, userId));
    await tx.insert(auditLogs).values({ actorUserId: actorId, action: "PROFILE_BOOST_ACTIVATED", targetTable: "profiles", targetId: userId, metadata: {} });
    return { ok: true as const };
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: `Monthly Spotlight Boost quota (${quotas.monthlyBoosts}) reached for this billing cycle.` },
      { status: 402 }
    );
  }

  return NextResponse.json({
    ok: true,
    boostedUntil: boostedUntil.toISOString(),
    message: "Your profile is boosted to the top of directory & match queues for 7 days.",
  });
}

export const POST = safeRoute(handlePOST);
