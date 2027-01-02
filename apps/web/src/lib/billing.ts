import { and, eq, gt, inArray, ne, sql } from "drizzle-orm";
import { consultationBookings, crmLeads, gstInvoices, invoiceCounters, membershipPlans, notifications, profiles, razorpayOrders, subscriptions } from "@justshadi/db";
import type { getDb } from "./db";
import { computeMembershipPeriod, DAY_MS, type PlanPrice } from "./membership-period";
import { computeGstBreakdown, formatInvoiceNumber, indianFiscalYear } from "./gst-invoice";
import { resolvePlaceOfSupply } from "./gst-states";

export type Db = ReturnType<typeof getDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function placeOfSupplyFor(
  tx: Pick<Db, "select">,
  order: { userId: string | null; customerGstin: string | null; billingState: string | null }
): Promise<string | null> {
  const [member] = order.userId
    ? await tx.select({ stateSlug: profiles.stateSlug }).from(profiles).where(eq(profiles.userId, order.userId)).limit(1)
    : [];
  return resolvePlaceOfSupply({ customerGstin: order.customerGstin, billingState: order.billingState, profileStateSlug: member?.stateSlug });
}

/**
 * Allocates the next gapless invoice number for the current Indian financial year.
 * Must run inside the same transaction as the invoice insert so a rollback also rolls back the sequence.
 */
export async function nextInvoiceNumber(tx: Tx, now: Date = new Date()): Promise<string> {
  const fy = indianFiscalYear(now);
  const [row] = await tx
    .insert(invoiceCounters)
    .values({ fiscalYear: fy, lastNumber: 1 })
    .onConflictDoUpdate({ target: invoiceCounters.fiscalYear, set: { lastNumber: sql`${invoiceCounters.lastNumber} + 1` } })
    .returning({ n: invoiceCounters.lastNumber });
  if (!row) throw new Error("invoice counter returned no row");
  return formatInvoiceNumber(fy, row.n);
}

export type FulfillResult =
  | { status: "fulfilled" | "already_fulfilled"; planCode: string; invoiceId: string | null; invoiceNumber: string | null; endsAt: Date | null }
  | { status: "not_found" }
  | { status: "wrong_kind" };

/**
 * Settles a verified membership payment exactly once, atomically.
 *
 * Everything — order status, subscription swap, GST invoice, notification — commits or rolls back together, so a
 * failure can never leave a customer "paid but without a plan". The order row is locked (`FOR UPDATE`) so the browser
 * verify call, the Razorpay webhook and double-clicks serialise instead of racing into duplicate subscriptions/invoices.
 * A previously half-processed order (status PAID but no subscription) is healed rather than reported as done.
 */
export async function fulfillMembershipOrder(
  db: Db,
  args: { razorpayOrderId: string; paymentId: string; requiredUserId?: string; actorUserId?: string | null; source: "verify" | "webhook" }
): Promise<FulfillResult> {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(razorpayOrders)
      .where(eq(razorpayOrders.razorpayOrderId, args.razorpayOrderId))
      .limit(1)
      .for("update");

    if (!order || !order.userId) return { status: "not_found" as const };
    if (args.requiredUserId && order.userId !== args.requiredUserId) return { status: "not_found" as const };
    if (order.kind !== "MEMBERSHIP") return { status: "wrong_kind" as const };

    const refs = [order.razorpayPaymentId, args.paymentId, order.razorpayOrderId].filter((r): r is string => Boolean(r));
    const [existingSub] = await tx
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, order.userId), inArray(subscriptions.paymentReference, refs)))
      .limit(1);

    if (order.status === "PAID" && existingSub) {
      const [inv] = await tx.select().from(gstInvoices).where(eq(gstInvoices.subscriptionId, existingSub.id)).limit(1);
      return {
        status: "already_fulfilled" as const,
        planCode: existingSub.planCode,
        invoiceId: inv?.id ?? null,
        invoiceNumber: inv?.invoiceNumber ?? null,
        endsAt: existingSub.endsAt ?? null,
      };
    }

    // A refunded/failed order must never be re-activated by a late or replayed callback.
    if (order.status === "REFUNDED" || order.status === "FAILED") return { status: "not_found" as const };

    await tx
      .update(razorpayOrders)
      .set({ razorpayPaymentId: order.razorpayPaymentId ?? args.paymentId, status: "PAID" })
      .where(eq(razorpayOrders.id, order.id));

    const durationDays = order.billingCycle === "ANNUAL" ? 365 : 30;
    const nowMs = Date.now();
    const planRows = await tx.select({ code: membershipPlans.code, monthlyInr: membershipPlans.monthlyInr, annualInr: membershipPlans.annualInr }).from(membershipPlans);
    const planMap = new Map<string, PlanPrice>(planRows.map((p) => [p.code, p]));
    const activePaid = (
      await tx
        .select({ planCode: subscriptions.planCode, billingCycle: subscriptions.billingCycle, startsAt: subscriptions.startsAt, endsAt: subscriptions.endsAt, valueInr: subscriptions.valueInr })
        .from(subscriptions)
        .where(and(eq(subscriptions.userId, order.userId), eq(subscriptions.status, "ACTIVE"), ne(subscriptions.planCode, "FREE"), gt(subscriptions.endsAt, new Date(nowMs))))
    );
    const orderedPlan = planMap.get(order.planCode);
    // Same-plan renewals stack, upgrades convert unused value into bonus days, a lower plan never replaces a higher one
    // (see lib/membership-period.ts). An unknown plan cannot happen (foreign key), but fall back to "starts now".
    const period = orderedPlan
      ? computeMembershipPeriod({ nowMs, ordered: orderedPlan, orderedCycle: order.billingCycle, durationDays, plans: planMap, active: activePaid })
      : { planCode: order.planCode, endsAt: new Date(nowMs + durationDays * DAY_MS), mode: "new" as const, bonusDays: 0, billingCycle: order.billingCycle, carriedInr: 0 };
    const endsAt = period.endsAt;

    await tx.update(subscriptions).set({ status: "EXPIRED" }).where(and(eq(subscriptions.userId, order.userId), eq(subscriptions.status, "ACTIVE")));
    const [sub] = await tx
      .insert(subscriptions)
      .values({
        userId: order.userId,
        planCode: period.planCode,
        billingCycle: period.billingCycle,
        valueInr: Math.round(order.amountPaise / 100 + period.carriedInr),
        status: "ACTIVE",
        paymentReference: order.razorpayPaymentId ?? args.paymentId,
        endsAt,
      })
      .returning();

    const gst = computeGstBreakdown(Math.round(order.amountPaise / 100));
    const invoiceNumber = await nextInvoiceNumber(tx);
    const [inv] = await tx
      .insert(gstInvoices)
      .values({
        invoiceNumber,
        userId: order.userId,
        subscriptionId: sub?.id ?? null,
        subtotalInr: gst.subtotalInr,
        gstAmountInr: gst.gstAmountInr,
        totalInr: gst.totalInr,
        customerGstin: order.customerGstin,
        placeOfSupply: await placeOfSupplyFor(tx, order),
      })
      .returning();

    await tx.insert(notifications).values({
      userId: order.userId,
      kind: "SUBSCRIPTION_ACTIVE",
      title: `${period.planCode} Membership Activated`,
      body:
        period.mode === "upgrade" && period.bonusDays > 0
          ? `Invoice ${invoiceNumber} issued (${order.billingCycle}). The unused value of your earlier plan was added as ${period.bonusDays} bonus days.`
          : period.mode === "kept_higher"
            ? `Invoice ${invoiceNumber} issued (${order.billingCycle}). You already had a higher plan, so it was extended instead.`
            : `Invoice ${invoiceNumber} issued (${order.billingCycle}).`,
      href: `/api/billing/invoice/${inv?.id ?? ""}`,
    });

    return {
      status: "fulfilled" as const,
      planCode: period.planCode,
      invoiceId: inv?.id ?? null,
      invoiceNumber,
      endsAt,
    };
  });
}

/**
 * Settles a verified Pandit-Ji priority-token payment. It issues its own invoice and deliberately does NOT touch
 * subscriptions: routing these orders through the membership logic used to expire a paying member's plan.
 */
export async function settleConsultationToken(
  db: Db,
  args: { razorpayOrderId: string; paymentId: string }
): Promise<{ status: "settled" | "already_settled" | "not_found" | "wrong_kind"; bookingRef: string | null }> {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(razorpayOrders)
      .where(eq(razorpayOrders.razorpayOrderId, args.razorpayOrderId))
      .limit(1)
      .for("update");
    if (!order) return { status: "not_found" as const, bookingRef: null };
    if (order.kind !== "CONSULTATION_TOKEN") return { status: "wrong_kind" as const, bookingRef: null };
    if (order.status === "REFUNDED") return { status: "not_found" as const, bookingRef: order.bookingRef };

    const already = order.status === "PAID";
    if (!already) {
      await tx
        .update(razorpayOrders)
        .set({ status: "PAID", razorpayPaymentId: order.razorpayPaymentId ?? args.paymentId })
        .where(eq(razorpayOrders.id, order.id));

      // Money received means an invoice (or, without a GSTIN, a receipt), in the same transaction as the settlement.
      const gst = computeGstBreakdown(Math.round(order.amountPaise / 100));
      await tx.insert(gstInvoices).values({
        invoiceNumber: await nextInvoiceNumber(tx),
        userId: order.userId,
        bookingRef: order.bookingRef,
        subtotalInr: gst.subtotalInr,
        gstAmountInr: gst.gstAmountInr,
        totalInr: gst.totalInr,
        customerGstin: order.customerGstin,
        placeOfSupply: await placeOfSupplyFor(tx, order),
      });
    }
    const [booking] = await tx
      .update(consultationBookings)
      .set({ priorityStatus: "PAID" })
      .where(eq(consultationBookings.razorpayOrderId, order.razorpayOrderId))
      .returning({ leadId: consultationBookings.leadId });
    if (booking?.leadId && !already) {
      // The lead only says "Priority" once money has actually been verified.
      await tx
        .update(crmLeads)
        .set({ message: sql`coalesce(${crmLeads.message}, '') || ' | PRIORITY TOKEN PAID (₹251)'` })
        .where(eq(crmLeads.id, booking.leadId));
    }
    return { status: already ? ("already_settled" as const) : ("settled" as const), bookingRef: order.bookingRef };
  });
}

/** Sandbox (no-gateway) payment settlement is a dev/preview aid: never in production, never next to live keys. */
export function sandboxPaymentsAllowed(): boolean {
  if (process.env.RAZORPAY_KEY_SECRET) return false;
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_SANDBOX_PAYMENTS === "true";
}

/**
 * Fulfills or renews an Apple App Store / Google Play In-App Purchase membership atomically,
 * reusing the canonical `computeMembershipPeriod` upgrade/stacking rules and GST ledger.
 */
export async function fulfillStoreIapMembership(
  db: Db,
  args: {
    userId: string;
    actorUserId: string;
    store: "apple" | "google";
    productId: string;
    planCode: "SILVER" | "GOLD" | "PLATINUM" | "ELITE";
    billingCycle: "MONTHLY" | "ANNUAL";
    paymentReference: string;
    amountInr: number;
    periodEndsAt?: Date | null;
    customerGstin?: string | null;
    billingState?: string | null;
  }
): Promise<{
  status: "fulfilled" | "already_fulfilled" | "conflict";
  planCode: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  endsAt: Date | null;
}> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`iap:ref:${args.paymentReference}`}))`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`iap:${args.userId}`}))`);

    const [existingSub] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.paymentReference, args.paymentReference))
      .limit(1);

    if (existingSub) {
      if (existingSub.userId !== args.userId) {
        return {
          status: "conflict" as const,
          planCode: existingSub.planCode,
          invoiceId: null,
          invoiceNumber: null,
          endsAt: null,
        };
      }
      const [inv] = await tx.select().from(gstInvoices).where(eq(gstInvoices.subscriptionId, existingSub.id)).limit(1);
      return {
        status: "already_fulfilled" as const,
        planCode: existingSub.planCode,
        invoiceId: inv?.id ?? null,
        invoiceNumber: inv?.invoiceNumber ?? null,
        endsAt: existingSub.endsAt ?? null,
      };
    }

    const nowMs = Date.now();
    const durationDays = args.billingCycle === "ANNUAL" ? 365 : 30;
    const planRows = await tx
      .select({ code: membershipPlans.code, monthlyInr: membershipPlans.monthlyInr, annualInr: membershipPlans.annualInr })
      .from(membershipPlans);
    const planMap = new Map<string, PlanPrice>(planRows.map((p) => [p.code, p]));
    const activePaid = await tx
      .select({
        planCode: subscriptions.planCode,
        billingCycle: subscriptions.billingCycle,
        startsAt: subscriptions.startsAt,
        endsAt: subscriptions.endsAt,
        valueInr: subscriptions.valueInr,
      })
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, args.userId), eq(subscriptions.status, "ACTIVE"), ne(subscriptions.planCode, "FREE"), gt(subscriptions.endsAt, new Date(nowMs))));

    const orderedPlan = planMap.get(args.planCode);
    const period = orderedPlan
      ? computeMembershipPeriod({
          nowMs,
          ordered: orderedPlan,
          orderedCycle: args.billingCycle,
          durationDays,
          plans: planMap,
          active: activePaid,
        })
      : {
          planCode: args.planCode,
          endsAt: new Date(nowMs + durationDays * DAY_MS),
          mode: "new" as const,
          bonusDays: 0,
          billingCycle: args.billingCycle,
          carriedInr: 0,
        };

    const endsAt =
      args.periodEndsAt && args.periodEndsAt.getTime() > period.endsAt.getTime()
        ? args.periodEndsAt
        : period.endsAt;

    await tx.update(subscriptions).set({ status: "EXPIRED" }).where(and(eq(subscriptions.userId, args.userId), eq(subscriptions.status, "ACTIVE")));
    const [sub] = await tx
      .insert(subscriptions)
      .values({
        userId: args.userId,
        planCode: period.planCode,
        billingCycle: period.billingCycle,
        valueInr: Math.round(args.amountInr + period.carriedInr),
        status: "ACTIVE",
        paymentReference: args.paymentReference,
        endsAt,
      })
      .returning();

    const gst = computeGstBreakdown(Math.round(args.amountInr));
    const invoiceNumber = await nextInvoiceNumber(tx);
    const [memberProf] = await tx.select({ stateSlug: profiles.stateSlug }).from(profiles).where(eq(profiles.userId, args.userId)).limit(1);
    const customerGstin = args.customerGstin?.trim() || null;
    const billingState = args.billingState?.trim() || null;
    const [inv] = await tx
      .insert(gstInvoices)
      .values({
        invoiceNumber,
        userId: args.userId,
        subscriptionId: sub?.id ?? null,
        subtotalInr: gst.subtotalInr,
        gstAmountInr: gst.gstAmountInr,
        totalInr: gst.totalInr,
        customerGstin,
        placeOfSupply: resolvePlaceOfSupply({
          customerGstin,
          billingState,
          profileStateSlug: memberProf?.stateSlug,
        }),
      })
      .returning();

    await tx.insert(notifications).values({
      userId: args.userId,
      kind: "SUBSCRIPTION_ACTIVE",
      title: `${period.planCode} Membership Activated`,
      body: `Store purchase (${args.store === "apple" ? "App Store" : "Google Play"}) verified · Invoice ${invoiceNumber}.`,
      href: "/app/upgrade",
    });

    return {
      status: "fulfilled" as const,
      planCode: period.planCode,
      invoiceId: inv?.id ?? null,
      invoiceNumber,
      endsAt,
    };
  });
}

/**
 * Handles Apple/Google refund, revocation, or store expiration events consistently with Razorpay refunds:
 * expires the refunded/revoked store period and restores any valid unrefunded earlier paid plan.
 */
export async function revokeStoreIapMembership(
  db: Db,
  paymentReference: string,
  reason: "REFUNDED" | "REVOKED" | "EXPIRED"
): Promise<{ ok: boolean; userId: string | null; restoredEarlierPlan: boolean }> {
  return db.transaction(async (tx) => {
    const [bought] = await tx.select().from(subscriptions).where(eq(subscriptions.paymentReference, paymentReference)).limit(1);
    if (!bought) return { ok: false, userId: null, restoredEarlierPlan: false };

    let restoredEarlierPlan = false;
    if (bought.status === "ACTIVE") {
      await tx.update(subscriptions).set({ status: "EXPIRED" }).where(eq(subscriptions.id, bought.id));
      const candidates = await tx
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.userId, bought.userId),
            eq(subscriptions.status, "EXPIRED"),
            ne(subscriptions.id, bought.id),
            ne(subscriptions.planCode, "FREE"),
            gt(subscriptions.endsAt, new Date()),
            sql`${subscriptions.startsAt} < ${bought.startsAt}`
          )
        )
        .orderBy(sql`${subscriptions.endsAt} DESC`)
        .limit(5);
      const restore = candidates[0];
      if (restore) {
        await tx.update(subscriptions).set({ status: "ACTIVE" }).where(eq(subscriptions.id, restore.id));
        restoredEarlierPlan = true;
      }
    }

    await tx.insert(notifications).values({
      userId: bought.userId,
      kind: "SUBSCRIPTION_UPDATED",
      title: `Membership ${reason === "EXPIRED" ? "Ended" : "Reversed"}`,
      body: restoredEarlierPlan
        ? "Your prior membership period has been restored automatically."
        : "Your store subscription status has been updated.",
      href: "/app/upgrade",
    });

    return { ok: true, userId: bought.userId, restoredEarlierPlan };
  });
}
