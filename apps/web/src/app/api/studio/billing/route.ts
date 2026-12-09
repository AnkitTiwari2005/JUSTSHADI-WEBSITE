import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  gstInvoices,
  membershipPlans,
  notifications,
  platformSettings,
  profiles,
  subscriptions,
  users,
} from "@justshadi/db";
import { getSessionContext, isStaffRole, normalizeIndianMobile, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { buildInvoiceNumber, computeGstBreakdown } from "@/lib/gst-invoice";

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, invoices: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  const plans = await db.select().from(membershipPlans);
  const invoices = await db
    .select({
      id: gstInvoices.id,
      invoiceNumber: gstInvoices.invoiceNumber,
      subtotalInr: gstInvoices.subtotalInr,
      gstAmountInr: gstInvoices.gstAmountInr,
      totalInr: gstInvoices.totalInr,
      customerGstin: gstInvoices.customerGstin,
      issuedAt: gstInvoices.issuedAt,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
      memberCode: users.memberCode,
    })
    .from(gstInvoices)
    .innerJoin(users, eq(gstInvoices.userId, users.id))
    .leftJoin(profiles, eq(gstInvoices.userId, profiles.userId))
    .orderBy(desc(gstInvoices.issuedAt))
    .limit(50);

  return NextResponse.json({ ok: true, settings, plans, invoices });
}

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = (await req.json()) as {
    action?: "toggle_pricing_mode" | "manual_activate" | "update_plan_price";
    pricingMode?: "FREE_PROMO" | "PAID_ACTIVE";
    announcementText?: string;
    mobile?: string;
    planCode?: string;
    durationDays?: number;
    amountInr?: number;
    paymentReference?: string;
    customerGstin?: string;
    monthlyInr?: number;
    annualInr?: number;
  };
  const db = getDb();

  if (body.action === "toggle_pricing_mode") {
    if (ctx.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ ok: false, error: "Only Super Admin may switch global pricing mode." }, { status: 403 });
    }
    const mode = body.pricingMode === "PAID_ACTIVE" ? "PAID_ACTIVE" : "FREE_PROMO";
    await db
      .update(platformSettings)
      .set({
        pricingMode: mode,
        ...(body.announcementText ? { announcementText: body.announcementText.trim().slice(0, 180) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, 1));
    await writeAuditLog(ctx.user.id, "MASTER_PRICING_SWITCH", "platform_settings", "1", { pricingMode: mode });
    return NextResponse.json({ ok: true, pricingMode: mode });
  }

  if (body.action === "update_plan_price" && body.planCode) {
    if (ctx.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ ok: false, error: "Only Super Admin may update plan pricing." }, { status: 403 });
    }
    await db
      .update(membershipPlans)
      .set({
        ...(typeof body.monthlyInr === "number" ? { monthlyInr: Math.max(0, body.monthlyInr) } : {}),
        ...(typeof body.annualInr === "number" ? { annualInr: Math.max(0, body.annualInr) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(membershipPlans.code, body.planCode.toUpperCase()));
    await writeAuditLog(ctx.user.id, "PLAN_PRICE_UPDATED", "membership_plans", body.planCode.toUpperCase());
    return NextResponse.json({ ok: true });
  }

  if (body.action === "manual_activate") {
    const mobile = normalizeIndianMobile(body.mobile ?? "");
    const planCode = (body.planCode ?? "GOLD").toUpperCase();
    const [target] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
    if (!target) {
      return NextResponse.json({ ok: false, error: `No registered member with mobile ${mobile}.` }, { status: 404 });
    }

    const days = Math.max(15, Number(body.durationDays ?? 90));
    const endsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    await db.update(subscriptions).set({ status: "EXPIRED" }).where(eq(subscriptions.userId, target.id));

    const [sub] = await db
      .insert(subscriptions)
      .values({
        userId: target.id,
        planCode,
        billingCycle: "OFFICE_MANUAL",
        status: "ACTIVE",
        activatedManuallyById: ctx.user.id,
        paymentReference: (body.paymentReference || "ROHINI-DESK-CASH-UPI").slice(0, 120),
        endsAt,
      })
      .returning();

    const totalInr = Math.max(0, Number(body.amountInr ?? 1499));
    const gst = computeGstBreakdown(totalInr);
    const invoiceNumber = buildInvoiceNumber();

    const [inv] = await db
      .insert(gstInvoices)
      .values({
        invoiceNumber,
        userId: target.id,
        subscriptionId: sub?.id ?? null,
        subtotalInr: gst.subtotalInr,
        gstAmountInr: gst.gstAmountInr,
        totalInr: gst.totalInr,
        customerGstin: body.customerGstin?.trim() || null,
      })
      .returning();

    await db.insert(notifications).values({
      userId: target.id,
      kind: "SUBSCRIPTION_ACTIVE",
      title: `${planCode} Plan Activated by Rohini Desk`,
      body: `Active for ${days} days. Download GST Invoice ${invoiceNumber}.`,
      href: `/api/billing/invoice/${inv?.id ?? ""}`,
    });

    await writeAuditLog(ctx.user.id, "OFFICE_MANUAL_PLAN_ACTIVATED", "subscriptions", sub?.id ?? null, {
      targetUserId: target.id,
      planCode,
      totalInr,
      invoiceNumber,
    });

    return NextResponse.json({ ok: true, invoiceNumber, invoiceId: inv?.id, endsAt: endsAt.toISOString() });
  }

  return NextResponse.json({ ok: false, error: "Invalid studio billing request." }, { status: 400 });
}
