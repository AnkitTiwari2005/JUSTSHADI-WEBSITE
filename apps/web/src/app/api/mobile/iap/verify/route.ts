import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { membershipPlans } from "@justshadi/db";
import { MEMBERSHIP_PLANS } from "@justshadi/shared";
import { checkRateLimit, getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { fulfillStoreIapMembership } from "@/lib/billing";
import { normalizeAndValidateGstin } from "@/lib/gst-invoice";
import { forbidDelegate, forbidStaff, requirePhoneVerified } from "@/lib/guards";
import { dispatchExpoPushForUser } from "@/lib/push-sender";
import { resolveMobileSku, verifyAppleStorePurchase, verifyGooglePlayPurchase } from "@/lib/iap-verify";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const denied = forbidDelegate(ctx, "Only the primary member can complete store purchases.") ?? requirePhoneVerified(ctx);
  if (denied) return denied;

  if (!checkRateLimit(`iap:${ctx.effectiveUserId}`, 15, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many purchase verification requests." }, { status: 429 });
  }

  const body = await readJsonBody<{
    platform?: "ios" | "android";
    productId?: string;
    transactionId?: string;
    signedTransactionInfo?: string;
    purchaseToken?: string;
    packageName?: string;
    gstin?: string;
    customerGstin?: string;
    billingState?: string;
  }>(req, 32 * 1024);

  const gstCheck = normalizeAndValidateGstin(body?.customerGstin ?? body?.gstin);
  if (!gstCheck.valid) {
    return NextResponse.json({ ok: false, error: "Invalid GSTIN format or checksum." }, { status: 422 });
  }
  const billingState =
    typeof body?.billingState === "string" ? body.billingState.trim().slice(0, 60) || null : null;

  const platform = body?.platform;
  const productId = typeof body?.productId === "string" ? body.productId.trim() : "";
  if ((platform !== "ios" && platform !== "android") || !productId) {
    return NextResponse.json({ ok: false, error: "Valid platform and productId are required." }, { status: 422 });
  }

  const sku = resolveMobileSku(productId);
  if (!sku) {
    return NextResponse.json({ ok: false, error: "Unsupported membership SKU." }, { status: 422 });
  }

  const verified =
    platform === "ios"
      ? await verifyAppleStorePurchase({
          productId,
          transactionId: typeof body?.transactionId === "string" ? body.transactionId : undefined,
          signedTransactionInfo: typeof body?.signedTransactionInfo === "string" ? body.signedTransactionInfo : undefined,
        })
      : await verifyGooglePlayPurchase({
          productId,
          purchaseToken: typeof body?.purchaseToken === "string" ? body.purchaseToken : "",
          packageName: typeof body?.packageName === "string" ? body.packageName : undefined,
        });

  if (!verified.ok) {
    return NextResponse.json({ ok: false, error: verified.error }, { status: 400 });
  }

  const db = getDb();
  const [dbPlan] = await db.select().from(membershipPlans).where(eq(membershipPlans.code, sku.planCode)).limit(1);
  const catalogPlan = MEMBERSHIP_PLANS.find((p) => p.code === sku.planCode);
  const amountInr =
    sku.billingCycle === "ANNUAL"
      ? (dbPlan?.annualInr ?? catalogPlan?.annualInr ?? 6699)
      : (dbPlan?.monthlyInr ?? catalogPlan?.monthlyInr ?? 799);

  const result = await fulfillStoreIapMembership(db, {
    userId: ctx.effectiveUserId,
    actorUserId: ctx.user.id,
    store: platform === "ios" ? "apple" : "google",
    productId: sku.productId,
    planCode: sku.planCode,
    billingCycle: sku.billingCycle,
    paymentReference: verified.data.paymentReference,
    amountInr,
    periodEndsAt: verified.data.endsAt,
    customerGstin: gstCheck.value,
    billingState,
  });

  if (result.status === "conflict") {
    return NextResponse.json(
      { ok: false, error: "This store purchase is already linked to another JustShadi account." },
      { status: 409 }
    );
  }

  if (result.status === "fulfilled") {
    await writeAuditLog(ctx.user.id, "IAP_PURCHASE_VERIFIED", "subscriptions", null, {
      store: platform,
      productId: sku.productId,
      planCode: result.planCode,
      invoiceNumber: result.invoiceNumber,
      paymentReference: verified.data.paymentReference,
    });
    await dispatchExpoPushForUser(db, ctx.effectiveUserId, {
      title: `${result.planCode} Membership Activated`,
      body: `Invoice ${result.invoiceNumber ?? ""} is ready in your Membership billing tab.`,
      data: { kind: "SUBSCRIPTION_ACTIVE", href: "/app/upgrade" },
    });
  }

  return NextResponse.json({
    ok: true,
    status: result.status,
    planCode: result.planCode,
    invoiceId: result.invoiceId,
    invoiceNumber: result.invoiceNumber,
    endsAt: result.endsAt?.toISOString() ?? null,
  });
}

export const POST = safeRoute(handlePOST);
