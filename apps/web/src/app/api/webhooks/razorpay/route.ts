import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { razorpayOrders, subscriptions, timingSafeHexEqual, webhookEvents } from "@justshadi/db";
import { writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { fulfillMembershipOrder, settleConsultationToken } from "@/lib/billing";
import { safeRoute } from "@/lib/api-safe";

interface PaymentEntity {
  id?: string;
  order_id?: string;
  amount?: number;
  amount_refunded?: number;
  currency?: string;
  status?: string;
}
interface RazorpayEvent {
  event?: string;
  payload?: {
    payment?: { entity?: PaymentEntity };
    order?: { entity?: { id?: string } };
    refund?: { entity?: { payment_id?: string; amount?: number } };
  };
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false }, { status: 503 });

  const rawBody = await req.text();
  if (rawBody.length > 512 * 1024) return NextResponse.json({ ok: false, error: "Payload too large." }, { status: 413 });
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

  if (!webhookSecret) {
    console.error("[razorpay webhook] RAZORPAY_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ ok: false, error: "Webhook secret missing." }, { status: 503 });
  }
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  if (!timingSafeHexEqual(expected, signature)) {
    return NextResponse.json({ ok: false, error: "Invalid signature." }, { status: 401 });
  }

  let event: RazorpayEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayEvent;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid webhook JSON." }, { status: 400 });
  }

  if (!event || typeof event !== "object" || Array.isArray(event)) {
    return NextResponse.json({ ok: false, error: "Invalid webhook payload." }, { status: 400 });
  }
  const eventType = typeof event.event === "string" ? event.event.slice(0, 60) : "unknown";
  const eventId = (req.headers.get("x-razorpay-event-id") ?? "").slice(0, 120) || `body:${crypto.createHash("sha256").update(rawBody).digest("hex")}`;
  const db = getDb();

  try {
    // Razorpay delivers at-least-once; skip events we have already fully processed.
    const [seen] = await db.select({ id: webhookEvents.eventId }).from(webhookEvents).where(eq(webhookEvents.eventId, eventId)).limit(1);
    if (seen) return NextResponse.json({ ok: true, duplicate: true });

    const payment = event.payload?.payment?.entity;
    const orderId = payment?.order_id ?? event.payload?.order?.entity?.id;

    if ((eventType === "payment.captured" || eventType === "order.paid") && orderId && payment?.id) {
      const [order] = await db.select().from(razorpayOrders).where(eq(razorpayOrders.razorpayOrderId, orderId)).limit(1);
      if (order) {
        // Never trust the order alone: the captured amount/currency must match what we asked Razorpay to charge.
        const amountMatches = typeof payment.amount === "number" && payment.amount === order.amountPaise && (payment.currency ?? "INR") === "INR";
        if (!amountMatches) {
          await writeAuditLog(order.userId, "RAZORPAY_WEBHOOK_AMOUNT_MISMATCH", "razorpay_orders", order.id, {
            expected: order.amountPaise,
            got: payment.amount ?? null,
          });
        } else if (order.kind === "CONSULTATION_TOKEN") {
          const r = await settleConsultationToken(db, { razorpayOrderId: orderId, paymentId: payment.id });
          if (r.status === "settled") await writeAuditLog(order.userId, "RAZORPAY_WEBHOOK_TOKEN_PAID", "razorpay_orders", order.id, { bookingRef: r.bookingRef });
        } else {
          const r = await fulfillMembershipOrder(db, { razorpayOrderId: orderId, paymentId: payment.id, source: "webhook" });
          if (r.status === "fulfilled") await writeAuditLog(order.userId, "RAZORPAY_WEBHOOK_CAPTURED", "razorpay_orders", order.id, { planCode: r.planCode, invoiceNumber: r.invoiceNumber });
        }
      }
    } else if ((eventType === "refund.processed" || eventType === "refund.created") && event.payload?.refund?.entity?.payment_id) {
      const refundedPaymentId = event.payload.refund.entity.payment_id;
      const [order] = await db.select().from(razorpayOrders).where(eq(razorpayOrders.razorpayPaymentId, refundedPaymentId)).limit(1);
      if (order && eventType === "refund.processed") {
        // Razorpay reports the refunded amount in paise. A partial / goodwill refund must NOT cancel the membership; only a
        // refund that covers the whole payment does. (A missing amount is treated as full: the safe, old behaviour.)
        const refundedPaise = Number(event.payload.refund.entity.amount);
        const totalRefundedPaise = Number(event.payload.payment?.entity?.amount_refunded); // cumulative, when Razorpay includes it
        const isFullRefund =
          !Number.isFinite(refundedPaise) ||
          refundedPaise <= 0 ||
          refundedPaise >= order.amountPaise ||
          (Number.isFinite(totalRefundedPaise) && totalRefundedPaise >= order.amountPaise);
        if (isFullRefund) {
          await db.transaction(async (tx) => {
            await tx.update(razorpayOrders).set({ status: "REFUNDED" }).where(eq(razorpayOrders.id, order.id));
            if (order.kind === "MEMBERSHIP" && order.userId) {
              // Revoke the entitlement that this payment bought.
              await tx
                .update(subscriptions)
                .set({ status: "EXPIRED" })
                .where(and(eq(subscriptions.userId, order.userId), eq(subscriptions.paymentReference, refundedPaymentId)));
            }
          });
        }
        await writeAuditLog(order.userId, isFullRefund ? "RAZORPAY_REFUND_PROCESSED" : "RAZORPAY_PARTIAL_REFUND_PROCESSED", "razorpay_orders", order.id, {
          paymentId: refundedPaymentId,
          refundedPaise: Number.isFinite(refundedPaise) ? refundedPaise : null,
          orderPaise: order.amountPaise,
          // Finance: a GST credit note is still due for the refunded value (credit notes are issued manually from the Razorpay report).
          creditNoteRequired: true,
        });
      }
    }

    await db.insert(webhookEvents).values({ eventId, eventType }).onConflictDoNothing();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[razorpay webhook] processing failed", eventType, err instanceof Error ? err.message : err);
    // 500 makes Razorpay retry; nothing partial was committed because fulfilment is a single transaction.
    return NextResponse.json({ ok: false, error: "Processing failed." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
