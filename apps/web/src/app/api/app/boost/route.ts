import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { profiles } from "@justshadi/db";
import { getSessionContext, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { getMemberQuotaSummary } from "@/lib/profile-service";

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const quotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);
  if (quotas.pricingMode !== "FREE_PROMO" && quotas.monthlyBoosts <= 0) {
    return NextResponse.json(
      { ok: false, error: "Profile Spotlight Boost is unlocked on Silver, Gold & Platinum plans." },
      { status: 402 }
    );
  }

  const boostedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const db = getDb();
  await db.update(profiles).set({ boostedUntil, updatedAt: new Date() }).where(eq(profiles.userId, ctx.effectiveUserId));
  await writeAuditLog(ctx.user.id, "PROFILE_BOOST_ACTIVATED", "profiles", ctx.effectiveUserId);

  return NextResponse.json({
    ok: true,
    boostedUntil: boostedUntil.toISOString(),
    message: "Your profile is boosted to the top of directory & match queues for 7 days.",
  });
}
