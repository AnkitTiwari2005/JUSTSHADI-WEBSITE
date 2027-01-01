import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { gstInvoices, membershipPlans, platformSettings, subscriptions } from "@justshadi/db";
import { MEMBERSHIP_PLANS } from "@justshadi/shared";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

async function handleGET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({
      ok: true,
      pricingMode: "FREE_PROMO",
      plans: MEMBERSHIP_PLANS,
      activeSubscription: null,
      invoices: [],
    });
  }
  const db = getDb();
  const [[settings], plans, ctx] = await Promise.all([
    db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
    db.select().from(membershipPlans),
    getSessionContext(req),
  ]);

  let activeSubscription: Partial<typeof subscriptions.$inferSelect> | null = null;
  let invoices: (typeof gstInvoices.$inferSelect)[] = [];

  if (ctx && !isStaffRole(ctx.user.role)) {
    const [[sub], rows] = await Promise.all([
      db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, ctx.effectiveUserId))
        .orderBy(desc(subscriptions.endsAt))
        .limit(1),
      // Receipts carry the member's payment references and GSTIN, so a family delegate is not shown them.
      ctx.actingAsDelegate ? [] : db.select().from(gstInvoices).where(eq(gstInvoices.userId, ctx.effectiveUserId)).orderBy(desc(gstInvoices.issuedAt)),
    ]);
    // A delegate sees which plan is running, not the payment reference or the amount.
    activeSubscription = sub && ctx.actingAsDelegate ? { planCode: sub.planCode, endsAt: sub.endsAt } : (sub ?? null);
    invoices = rows;
  }

  return NextResponse.json({
    ok: true,
    pricingMode: settings?.pricingMode ?? "FREE_PROMO",
    announcementText: settings?.announcementText ?? "",
    plans: plans.length ? plans : MEMBERSHIP_PLANS,
    activeSubscription,
    invoices,
  });
}

export const GET = safeRoute(handleGET);
