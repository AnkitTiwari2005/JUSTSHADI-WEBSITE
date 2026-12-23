import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { and, count, desc, eq, gt, ilike, inArray, ne, or } from "drizzle-orm";
import {
  gstInvoices,
  membershipPlans,
  notifications,
  platformSettings,
  profileMedia,
  profiles,
  razorpayOrders,
  subscriptions,
  users,
} from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import {
  getSessionContext,
  isBillingOrRmRole,
  isStaffRole,
  isSuperAdmin,
  normalizeIndianMobile,
  readJsonBody,
  writeAuditLogStrict,
} from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { nextInvoiceNumber } from "@/lib/billing";
import { companyIsGstRegistered, computeGstBreakdown, normalizeAndValidateGstin } from "@/lib/gst-invoice";
import { isGstStateCode, resolvePlaceOfSupply } from "@/lib/gst-states";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";

function escapeLike(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, invoices: [], orders: [], plans: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const { searchParams } = new URL(req.url);
  const memberQ = (searchParams.get("memberQ") ?? "").trim().slice(0, 60);

  if (memberQ.length >= 2) {
    const p = `%${escapeLike(memberQ)}%`;
    const matches = await db
      .select({
        userId: users.id,
        memberCode: users.memberCode,
        phoneE164: users.phoneE164,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
        citySlug: profiles.citySlug,
      })
      .from(users)
      .innerJoin(profiles, eq(profiles.userId, users.id))
      .where(
        and(
          inArray(users.role, ["MEMBER", "PARENT_DELEGATE"]),
          or(ilike(users.phoneE164, p), ilike(users.memberCode, p), ilike(profiles.firstName, p), ilike(profiles.lastName, p))
        )
      )
      .limit(12);
    return NextResponse.json({ ok: true, memberSuggestions: matches });
  }

  const [[settings], plans, invoices, orders] = await Promise.all([
    db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
    db.select().from(membershipPlans),
    db
      .select({
        id: gstInvoices.id,
        invoiceNumber: gstInvoices.invoiceNumber,
        subtotalInr: gstInvoices.subtotalInr,
        gstAmountInr: gstInvoices.gstAmountInr,
        totalInr: gstInvoices.totalInr,
        customerGstin: gstInvoices.customerGstin,
        bookingRef: gstInvoices.bookingRef,
        issuedAt: gstInvoices.issuedAt,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
        memberCode: users.memberCode,
      })
      .from(gstInvoices)
      .leftJoin(users, eq(gstInvoices.userId, users.id))
      .leftJoin(profiles, eq(gstInvoices.userId, profiles.userId))
      .orderBy(desc(gstInvoices.issuedAt))
      .limit(80),
    db
      .select({
        id: razorpayOrders.id,
        planCode: razorpayOrders.planCode,
        billingCycle: razorpayOrders.billingCycle,
        kind: razorpayOrders.kind,
        bookingRef: razorpayOrders.bookingRef,
        razorpayOrderId: razorpayOrders.razorpayOrderId,
        razorpayPaymentId: razorpayOrders.razorpayPaymentId,
        amountPaise: razorpayOrders.amountPaise,
        status: razorpayOrders.status,
        createdAt: razorpayOrders.createdAt,
        memberCode: users.memberCode,
        firstName: profiles.firstName,
      })
      .from(razorpayOrders)
      .leftJoin(users, eq(razorpayOrders.userId, users.id))
      .leftJoin(profiles, eq(razorpayOrders.userId, profiles.userId))
      .orderBy(desc(razorpayOrders.createdAt))
      .limit(50),
  ]);

  const [activePaid] = await db
    .select({ value: count() })
    .from(subscriptions)
    .where(and(eq(subscriptions.status, "ACTIVE"), gt(subscriptions.endsAt, new Date()), ne(subscriptions.planCode, "FREE")));

  return NextResponse.json({
    ok: true,
    settings,
    plans,
    invoices,
    orders,
    activeSubscriptionsCount: Number(activePaid?.value ?? 0),
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    action?: "toggle_pricing_mode" | "manual_activate" | "update_plan_price" | "update_photo_policy";
    pricingMode?: "FREE_PROMO" | "PAID_ACTIVE";
    announcementText?: string;
    mobile?: string;
    planCode?: string;
    durationDays?: number;
    amountInr?: number;
    paymentReference?: string;
    customerGstin?: string;
    billingState?: string;
    monthlyInr?: number;
    annualInr?: number;
    dailyViewLimit?: number | null;
    monthlyInterestLimit?: number | null;
    monthlyBoosts?: number;
    features?: string[];
    defaultPhotoVisibility?: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
    applyToExistingPhotos?: boolean;
  }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const db = getDb();

  if (body.action === "toggle_pricing_mode") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may switch global pricing mode." }, { status: 403 });
    }
    if (body.pricingMode !== "PAID_ACTIVE" && body.pricingMode !== "FREE_PROMO") {
      return NextResponse.json({ ok: false, error: "pricingMode must be FREE_PROMO or PAID_ACTIVE." }, { status: 422 });
    }
    const mode = body.pricingMode;
    await db
      .update(platformSettings)
      .set({
        pricingMode: mode,
        ...(typeof body.announcementText === "string" && body.announcementText.trim()
          ? { announcementText: body.announcementText.trim().slice(0, 180) }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, 1));
    revalidateTag("site-runtime");
    await writeAuditLogStrict(ctx.user.id, "MASTER_PRICING_SWITCH", "platform_settings", "1", { pricingMode: mode });
    return NextResponse.json({ ok: true, pricingMode: mode });
  }

  if (body.action === "update_photo_policy") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may change platform photo visibility policy." }, { status: 403 });
    }
    const vis = body.defaultPhotoVisibility;
    if (vis !== "ALL_SIGNED_IN" && vis !== "ACCEPTED_ONLY" && vis !== "ON_REQUEST") {
      return NextResponse.json({ ok: false, error: "Invalid default photo visibility level." }, { status: 422 });
    }
    await db
      .update(platformSettings)
      .set({ defaultPhotoVisibility: vis, updatedAt: new Date() })
      .where(eq(platformSettings.id, 1));
    let tightened = 0;
    if (body.applyToExistingPhotos === true) {
      // Retroactive changes may only make photos MORE private. A member who chose a stricter setting for their own photos
      // must never have it loosened by a platform-wide default.
      const stricterThan = vis === "ON_REQUEST" ? ["ALL_SIGNED_IN", "ACCEPTED_ONLY"] : vis === "ACCEPTED_ONLY" ? ["ALL_SIGNED_IN"] : [];
      if (stricterThan.length) {
        const changed = await db
          .update(profileMedia)
          .set({ visibility: vis })
          .where(and(eq(profileMedia.mediaType, "PHOTO"), inArray(profileMedia.visibility, stricterThan as ("ALL_SIGNED_IN" | "ACCEPTED_ONLY")[])))
          .returning({ id: profileMedia.id });
        tightened = changed.length;
      }
      invalidateDirectoryCache();
    }
    revalidateTag("site-runtime");
    await writeAuditLogStrict(ctx.user.id, "PHOTO_POLICY_UPDATED", "platform_settings", "1", {
      defaultPhotoVisibility: vis,
      applyToExistingPhotos: Boolean(body.applyToExistingPhotos),
      photosTightened: tightened,
    });
    return NextResponse.json({ ok: true, defaultPhotoVisibility: vis, photosTightened: tightened });
  }

  if (body.action === "update_plan_price" && body.planCode) {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may update plan pricing." }, { status: 403 });
    }
    const inBounds = (v: unknown, max: number) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max;
    if ((body.monthlyInr !== undefined && !inBounds(body.monthlyInr, 100000)) || (body.annualInr !== undefined && !inBounds(body.annualInr, 1000000))) {
      return NextResponse.json({ ok: false, error: "Prices must be numbers between 0 and ₹1,00,000 (monthly) / ₹10,00,000 (annual)." }, { status: 422 });
    }
    const monthly = typeof body.monthlyInr === "number" ? Math.round(body.monthlyInr) : undefined;
    const annual = typeof body.annualInr === "number" ? Math.round(body.annualInr) : undefined;
    if (monthly !== undefined && annual !== undefined && monthly > 0 && annual > 0 && annual > monthly * 12) {
      return NextResponse.json({ ok: false, error: "Annual price cannot exceed twelve times the monthly price." }, { status: 422 });
    }
    const cleanLimit = (v: unknown) => {
      if (v === null) return null;
      if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 50000) return Math.round(v);
      return undefined;
    };
    const dailyViewLimit = body.dailyViewLimit !== undefined ? cleanLimit(body.dailyViewLimit) : undefined;
    const monthlyInterestLimit = body.monthlyInterestLimit !== undefined ? cleanLimit(body.monthlyInterestLimit) : undefined;
    const monthlyBoosts =
      typeof body.monthlyBoosts === "number" && Number.isFinite(body.monthlyBoosts) && body.monthlyBoosts >= 0 && body.monthlyBoosts <= 100
        ? Math.round(body.monthlyBoosts)
        : undefined;
    const features = Array.isArray(body.features)
      ? body.features.map((f) => String(f ?? "").trim().slice(0, 120)).filter(Boolean).slice(0, 12)
      : undefined;

    if (
      monthly === undefined && annual === undefined && dailyViewLimit === undefined && monthlyInterestLimit === undefined &&
      monthlyBoosts === undefined && features === undefined
    ) {
      return NextResponse.json({ ok: false, error: "There was nothing to update." }, { status: 422 });
    }
    const planKey = String(body.planCode).toUpperCase();
    const [planExists] = await db.select({ code: membershipPlans.code }).from(membershipPlans).where(eq(membershipPlans.code, planKey)).limit(1);
    if (!planExists) return NextResponse.json({ ok: false, error: `Unknown plan code ${planKey}.` }, { status: 404 });
    await db
      .update(membershipPlans)
      .set({
        ...(monthly !== undefined ? { monthlyInr: monthly } : {}),
        ...(annual !== undefined ? { annualInr: annual } : {}),
        ...(dailyViewLimit !== undefined ? { dailyViewLimit } : {}),
        ...(monthlyInterestLimit !== undefined ? { monthlyInterestLimit } : {}),
        ...(monthlyBoosts !== undefined ? { monthlyBoosts } : {}),
        ...(features !== undefined ? { features } : {}),
        updatedAt: new Date(),
      })
      .where(eq(membershipPlans.code, String(body.planCode).toUpperCase()));
    await writeAuditLogStrict(ctx.user.id, "PLAN_PRICE_UPDATED", "membership_plans", String(body.planCode).toUpperCase());
    revalidateTag("site-runtime");
    revalidatePath("/membership");
    revalidatePath("/app/upgrade");
    return NextResponse.json({ ok: true });
  }

  if (body.action === "manual_activate") {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Unauthorized role for manual plan activation." }, { status: 403 });
    }
    const parsedMob = IndianMobileSchema.safeParse(body.mobile ?? "");
    if (!parsedMob.success) {
      return NextResponse.json({ ok: false, error: "Enter a valid 10-digit Indian mobile number." }, { status: 422 });
    }
    const gstCheck = normalizeAndValidateGstin(body.customerGstin);
    if (!gstCheck.valid) {
      return NextResponse.json({ ok: false, error: "Invalid 15-character GSTIN format." }, { status: 422 });
    }

    const mobile = normalizeIndianMobile(parsedMob.data);
    const planCode = String(body.planCode ?? "GOLD").toUpperCase();
    const [planRow] = await db.select({ code: membershipPlans.code }).from(membershipPlans).where(eq(membershipPlans.code, planCode)).limit(1);
    if (!planRow) {
      return NextResponse.json({ ok: false, error: `Unknown plan code ${planCode}.` }, { status: 422 });
    }

    const [target] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
    if (!target) {
      return NextResponse.json({ ok: false, error: `No registered member with mobile ${mobile}.` }, { status: 404 });
    }
    if (target.id === ctx.user.id) {
      return NextResponse.json({ ok: false, error: "You cannot activate a plan on your own account." }, { status: 403 });
    }
    if (target.role !== "MEMBER") {
      return NextResponse.json({ ok: false, error: "Plans can only be activated on member accounts." }, { status: 403 });
    }
    if (target.accountStatus === "SUSPENDED" || target.accountStatus === "DELETION_PENDING") {
      return NextResponse.json({ ok: false, error: "This account is suspended or awaiting deletion. Restore it before activating a plan." }, { status: 409 });
    }

    if (body.billingState && !isGstStateCode(body.billingState)) {
      return NextResponse.json({ ok: false, error: "Select a valid billing state." }, { status: 422 });
    }
    const [targetProfile] = await db.select({ stateSlug: profiles.stateSlug }).from(profiles).where(eq(profiles.userId, target.id)).limit(1);
    const placeOfSupply = resolvePlaceOfSupply({
      customerGstin: gstCheck.value,
      billingState: body.billingState,
      profileStateSlug: targetProfile?.stateSlug,
    });
    if (companyIsGstRegistered() && !placeOfSupply) {
      return NextResponse.json({ ok: false, error: "Select the customer's billing state for the GST invoice." }, { status: 422 });
    }

    const rawDays = Number(body.durationDays ?? 90);
    const days = Number.isFinite(rawDays) ? Math.max(15, Math.min(1825, Math.round(rawDays))) : 90;
    const endsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const rawAmount = Number(body.amountInr);
    if (!Number.isFinite(rawAmount) || rawAmount < 0 || rawAmount > 500000) {
      return NextResponse.json({ ok: false, error: "Enter the amount collected (0–5,00,000 INR) for the invoice." }, { status: 422 });
    }
    const totalInr = Math.round(rawAmount);
    const RM_MAX_DAYS = 365;
    const RM_MAX_AMOUNT_INR = 25000;
    if (!isSuperAdmin(ctx.user.role) && (days > RM_MAX_DAYS || totalInr > RM_MAX_AMOUNT_INR)) {
      return NextResponse.json(
        { ok: false, error: `RM activations are limited to ${RM_MAX_DAYS} days and ₹${RM_MAX_AMOUNT_INR}. Ask a Super Admin for larger grants.` },
        { status: 403 }
      );
    }
    const gst = computeGstBreakdown(totalInr);
    const paymentReference = (typeof body.paymentReference === "string" && body.paymentReference.trim()
      ? body.paymentReference.trim()
      : "ROHINI-DESK-CASH-UPI"
    ).slice(0, 120);

    const { sub, inv, invoiceNumber } = await db.transaction(async (tx) => {
      await tx.update(subscriptions).set({ status: "EXPIRED" }).where(eq(subscriptions.userId, target.id));
      const [createdSub] = await tx
        .insert(subscriptions)
        .values({
          userId: target.id,
          planCode,
          billingCycle: "OFFICE_MANUAL",
          valueInr: totalInr,
          status: "ACTIVE",
          activatedManuallyById: ctx.user.id,
          paymentReference,
          endsAt,
        })
        .returning();
      const number = await nextInvoiceNumber(tx);
      const [createdInv] = await tx
        .insert(gstInvoices)
        .values({
          invoiceNumber: number,
          userId: target.id,
          subscriptionId: createdSub?.id ?? null,
          subtotalInr: gst.subtotalInr,
          gstAmountInr: gst.gstAmountInr,
          totalInr: gst.totalInr,
          customerGstin: gstCheck.value,
          placeOfSupply,
        })
        .returning();
      await tx.insert(notifications).values({
        userId: target.id,
        kind: "SUBSCRIPTION_ACTIVE",
        title: `${planCode} Plan Activated by Rohini Desk`,
        body: `Active for ${days} days. Download invoice ${number}.`,
        href: `/api/billing/invoice/${createdInv?.id ?? ""}`,
      });
      return { sub: createdSub, inv: createdInv, invoiceNumber: number };
    });

    await writeAuditLogStrict(ctx.user.id, "OFFICE_MANUAL_PLAN_ACTIVATED", "subscriptions", sub?.id ?? null, {
      targetUserId: target.id,
      planCode,
      totalInr,
      invoiceNumber,
      days,
      paymentReference,
    });

    return NextResponse.json({ ok: true, invoiceNumber, invoiceId: inv?.id, endsAt: endsAt.toISOString() });
  }

  return NextResponse.json({ ok: false, error: "Invalid studio billing request." }, { status: 400 });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
