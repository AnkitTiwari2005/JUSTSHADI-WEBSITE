import { NextResponse } from "next/server";
import { and, count, eq, gte } from "drizzle-orm";
import { auditLogs, profiles } from "@justshadi/db";
import { getSessionContext, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { getMemberQuotaSummary } from "@/lib/profile-service";

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const quotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);
  if (quotas.pricingMode !== "FREE_PROMO") {
    if (quotas.monthlyBoosts <= 0) {
      return NextResponse.json(
        { ok: false, error: "Profile Spotlight Boost is unlocked on Gold & Platinum plans." },
        { status: 402 }
      );
    }
    const monthStart = new Date(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1);
    const [usedRow] = await db
      .select({ value: count() })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.targetId, ctx.effectiveUserId),
          eq(auditLogs.action, "PROFILE_BOOST_ACTIVATED"),
          gte(auditLogs.createdAt, monthStart)
        )
      );
    if (Number(usedRow?.value ?? 0) >= quotas.monthlyBoosts) {
      return NextResponse.json(
        { ok: false, error: `Monthly Spotlight Boost quota (${quotas.monthlyBoosts}) reached for this billing cycle.` },
        { status: 402 }
      );
    }
  }

  const boostedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.update(profiles).set({ boostedUntil, updatedAt: new Date() }).where(eq(profiles.userId, ctx.effectiveUserId));
  await writeAuditLog(ctx.user.id, "PROFILE_BOOST_ACTIVATED", "profiles", ctx.effectiveUserId);

  return NextResponse.json({
    ok: true,
    boostedUntil: boostedUntil.toISOString(),
    message: "Your profile is boosted to the top of directory & match queues for 7 days.",
  });
}
