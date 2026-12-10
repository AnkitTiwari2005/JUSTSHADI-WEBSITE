import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { gstInvoices, razorpayOrders, subscriptions, timingSafeHexEqual } from "@justshadi/db";
import { writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { buildInvoiceNumber, computeGstBreakdown } from "@/lib/gst-invoice";

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false }, { status: 503 });

  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

  if (!webhookSecret) {
    return NextResponse.json({ ok: false, error: "Webhook secret missing." }, { status: 400 });
  }
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  if (!timingSafeHexEqual(expected, signature)) {
    return NextResponse.json({ ok: false, error: "Invalid signature." }, { status: 401 });
  }

  let event: {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
  };
  try {
    event = JSON.parse(rawBody) as typeof event;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid webhook JSON." }, { status: 400 });
  }

  if (event.event === "payment.captured") {
    const orderId = event.payload?.payment?.entity?.order_id;
    const paymentId = event.payload?.payment?.entity?.id;
    if (orderId) {
      const db = getDb();
      const [order] = await db.select().from(razorpayOrders).where(eq(razorpayOrders.razorpayOrderId, orderId)).limit(1);
      if (order && order.status !== "PAID" && order.userId) {
        await db
          .update(razorpayOrders)
          .set({ status: "PAID", razorpayPaymentId: paymentId ?? null })
          .where(eq(razorpayOrders.id, order.id));

        await db.update(subscriptions).set({ status: "EXPIRED" }).where(eq(subscriptions.userId, order.userId));

        const durationDays = order.billingCycle === "ANNUAL" ? 365 : 30;
        const [sub] = await db
          .insert(subscriptions)
          .values({
            userId: order.userId,
            planCode: order.planCode,
            billingCycle: order.billingCycle,
            status: "ACTIVE",
            paymentReference: paymentId ?? orderId,
            endsAt: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000),
          })
          .returning();

        const gst = computeGstBreakdown(Math.round(order.amountPaise / 100));
        await db.insert(gstInvoices).values({
          invoiceNumber: buildInvoiceNumber(),
          userId: order.userId,
          subscriptionId: sub?.id ?? null,
          subtotalInr: gst.subtotalInr,
          gstAmountInr: gst.gstAmountInr,
          totalInr: gst.totalInr,
        });
        await writeAuditLog(order.userId, "RAZORPAY_WEBHOOK_CAPTURED", "subscriptions", sub?.id ?? null);
      }
    }
  }

  return NextResponse.json({ ok: true });
}
