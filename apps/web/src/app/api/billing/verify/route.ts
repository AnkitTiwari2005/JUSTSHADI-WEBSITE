import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { gstInvoices, notifications, razorpayOrders, subscriptions } from "@justshadi/db";
import { getSessionContext, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { buildInvoiceNumber, computeGstBreakdown } from "@/lib/gst-invoice";

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
    customerGstin?: string;
  };
  if (!body.razorpayOrderId) return NextResponse.json({ ok: false, error: "Missing order id." }, { status: 400 });

  const db = getDb();
  const [order] = await db
    .select()
    .from(razorpayOrders)
    .where(eq(razorpayOrders.razorpayOrderId, body.razorpayOrderId))
    .limit(1);

  if (!order || order.userId !== ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Order not found for your account." }, { status: 404 });
  }
  if (order.status === "PAID") {
    return NextResponse.json({ ok: true, message: "Payment already verified and active." });
  }

  const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
  const isSandboxOrder = order.razorpayOrderId.startsWith("order_sandbox_");

  if (!isSandboxOrder && secret) {
    const payId = body.razorpayPaymentId ?? "";
    const sig = body.razorpaySignature ?? "";
    const expected = crypto.createHmac("sha256", secret).update(`${order.razorpayOrderId}|${payId}`).digest("hex");
    if (expected !== sig) {
      return NextResponse.json({ ok: false, error: "Razorpay signature verification failed." }, { status: 400 });
    }
  } else if (!isSandboxOrder) {
    return NextResponse.json({ ok: false, error: "Razorpay secret not configured for live order." }, { status: 500 });
  }

  const finalPaymentId = body.razorpayPaymentId || `pay_sandbox_${Date.now().toString(36)}`;
  await db
    .update(razorpayOrders)
    .set({ razorpayPaymentId: finalPaymentId, status: "PAID" })
    .where(eq(razorpayOrders.id, order.id));

  const durationDays = order.billingCycle === "ANNUAL" ? 365 : 30;
  const endsAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);

  await db.update(subscriptions).set({ status: "EXPIRED" }).where(eq(subscriptions.userId, ctx.effectiveUserId));
  const [sub] = await db
    .insert(subscriptions)
    .values({
      userId: ctx.effectiveUserId,
      planCode: order.planCode,
      billingCycle: order.billingCycle,
      status: "ACTIVE",
      paymentReference: finalPaymentId,
      endsAt,
    })
    .returning();

  const totalInr = Math.round(order.amountPaise / 100);
  const gst = computeGstBreakdown(totalInr);
  const invoiceNumber = buildInvoiceNumber();

  const [inv] = await db
    .insert(gstInvoices)
    .values({
      invoiceNumber,
      userId: ctx.effectiveUserId,
      subscriptionId: sub?.id ?? null,
      subtotalInr: gst.subtotalInr,
      gstAmountInr: gst.gstAmountInr,
      totalInr: gst.totalInr,
      customerGstin: body.customerGstin?.trim() || null,
    })
    .returning();

  await db.insert(notifications).values({
    userId: ctx.effectiveUserId,
    kind: "SUBSCRIPTION_ACTIVE",
    title: `${order.planCode} Membership Activated`,
    body: `GST Invoice ${invoiceNumber} issued cleanly (${order.billingCycle}).`,
    href: `/api/billing/invoice/${inv?.id ?? ""}`,
  });

  await writeAuditLog(ctx.user.id, "RAZORPAY_PAYMENT_VERIFIED", "subscriptions", sub?.id ?? null, {
    planCode: order.planCode,
    invoiceNumber,
    sandbox: isSandboxOrder,
  });

  return NextResponse.json({
    ok: true,
    planCode: order.planCode,
    invoiceId: inv?.id,
    invoiceNumber,
    endsAt: endsAt.toISOString(),
  });
}
