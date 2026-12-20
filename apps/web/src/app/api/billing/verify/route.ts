import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { razorpayOrders, timingSafeHexEqual } from "@justshadi/db";
import { getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { forbidStaff } from "@/lib/guards";
import { fulfillMembershipOrder } from "@/lib/billing";
import { safeRoute } from "@/lib/api-safe";

/** Sandbox settlement is a development/preview aid: never in production, and never next to live keys. */
function sandboxSettlementAllowed(): boolean {
  if (process.env.RAZORPAY_KEY_SECRET) return false;
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_SANDBOX_PAYMENTS === "true";
}

async function handlePOST(req: Request) {
  try {
    if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
    const ctx = await getSessionContext(req);
    if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    const staffBlocked = forbidStaff(ctx);
    if (staffBlocked) return staffBlocked;

    const body = await readJsonBody<{
      razorpayOrderId?: unknown;
      razorpayPaymentId?: unknown;
      razorpaySignature?: unknown;
    }>(req, 8 * 1024);
    const orderId = typeof body?.razorpayOrderId === "string" ? body.razorpayOrderId : "";
    if (!orderId || orderId.length > 80) return NextResponse.json({ ok: false, error: "Missing order id." }, { status: 400 });

    const db = getDb();
    const [order] = await db.select().from(razorpayOrders).where(eq(razorpayOrders.razorpayOrderId, orderId)).limit(1);
    if (!order || order.userId !== ctx.effectiveUserId || order.kind !== "MEMBERSHIP") {
      return NextResponse.json({ ok: false, error: "Order not found for your account." }, { status: 404 });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
    const isSandboxOrder = order.razorpayOrderId.startsWith("order_sandbox_");
    let paymentId: string;

    if (isSandboxOrder) {
      if (!sandboxSettlementAllowed()) {
        return NextResponse.json({ ok: false, error: "Sandbox payment orders cannot be settled in this environment." }, { status: 400 });
      }
      paymentId = `pay_sandbox_${crypto.randomBytes(6).toString("hex")}`;
    } else {
      if (!secret) {
        return NextResponse.json({ ok: false, error: "Payments are not configured." }, { status: 503 });
      }
      paymentId = typeof body?.razorpayPaymentId === "string" ? body.razorpayPaymentId : "";
      const sig = typeof body?.razorpaySignature === "string" ? body.razorpaySignature : "";
      const expected = crypto.createHmac("sha256", secret).update(`${order.razorpayOrderId}|${paymentId}`).digest("hex");
      if (!paymentId || !timingSafeHexEqual(expected, sig)) {
        return NextResponse.json({ ok: false, error: "Razorpay signature verification failed." }, { status: 400 });
      }
    }

    const result = await fulfillMembershipOrder(db, {
      razorpayOrderId: order.razorpayOrderId,
      paymentId,
      requiredUserId: ctx.effectiveUserId,
      actorUserId: ctx.user.id,
      source: "verify",
    });

    if (result.status === "not_found" || result.status === "wrong_kind") {
      return NextResponse.json({ ok: false, error: "This order can no longer be activated." }, { status: 409 });
    }

    if (result.status === "fulfilled") {
      await writeAuditLog(ctx.user.id, "RAZORPAY_PAYMENT_VERIFIED", "subscriptions", null, {
        planCode: result.planCode,
        invoiceNumber: result.invoiceNumber,
        sandbox: isSandboxOrder,
      });
    }

    return NextResponse.json({
      ok: true,
      message: result.status === "already_fulfilled" ? "Payment already verified and active." : undefined,
      planCode: result.planCode,
      invoiceId: result.invoiceId ?? undefined,
      invoiceNumber: result.invoiceNumber ?? undefined,
      endsAt: result.endsAt?.toISOString(),
    });
  } catch (err) {
    console.error("[billing/verify] failed", err instanceof Error ? err.message : err);
    // Nothing was committed (single transaction), so the customer can safely retry.
    return NextResponse.json({ ok: false, error: "We could not finalise your payment right now. Please retry — you will not be charged twice." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
