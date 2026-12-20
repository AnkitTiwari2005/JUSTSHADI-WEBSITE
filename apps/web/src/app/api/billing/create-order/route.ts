import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { generateRandomHex, membershipPlans, platformSettings, razorpayOrders } from "@justshadi/db";
import { checkRateLimit, getClientIp, getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { forbidStaff } from "@/lib/guards";
import { normalizeAndValidateGstin } from "@/lib/gst-invoice";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to upgrade membership." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const ip = getClientIp(req);
  if (!checkRateLimit(`bill:${ctx.effectiveUserId}:${ip}`, 10, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many checkout requests. Please wait." }, { status: 429 });
  }

  const body = await readJsonBody<{
    planCode?: string;
    billingCycle?: "monthly" | "annual";
    customerGstin?: string;
  }>(req);
  if (!body) {
    return NextResponse.json({ ok: false, error: "Invalid JSON checkout payload." }, { status: 400 });
  }

  const gstCheck = normalizeAndValidateGstin(body.customerGstin);
  if (!gstCheck.valid) {
    return NextResponse.json({ ok: false, error: "Enter a valid 15-character Indian GSTIN or leave blank." }, { status: 422 });
  }

  const planCode = (typeof body.planCode === "string" ? body.planCode : "").toUpperCase().slice(0, 24);
  const cycle = body.billingCycle === "annual" ? "ANNUAL" : "MONTHLY";

  const db = getDb();
  const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  if (settings?.pricingMode === "FREE_PROMO") {
    return NextResponse.json(
      {
        ok: false,
        error: "Promotional Free Mode is active right now — all outreach & chat features are already unlocked at zero charge.",
      },
      { status: 400 }
    );
  }

  const [plan] = await db.select().from(membershipPlans).where(eq(membershipPlans.code, planCode)).limit(1);
  if (!plan || plan.monthlyInr === 0) {
    return NextResponse.json({ ok: false, error: "Select Silver, Gold, or Platinum paid tier." }, { status: 422 });
  }

  const priceInr = cycle === "ANNUAL" ? plan.annualInr : plan.monthlyInr;
  const amountPaise = priceInr * 100;

  let rzpOrderId = `order_sandbox_${generateRandomHex(8)}`;
  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? "";
  const isLiveGateway = Boolean(keyId && keySecret);

  // Fail CLOSED: a production deployment that forgot its Razorpay keys must not hand out free "sandbox" upgrades.
  if (!isLiveGateway && process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_PAYMENTS !== "true") {
    console.error("[billing/create-order] Razorpay keys are missing in production; refusing to create a sandbox order");
    return NextResponse.json({ ok: false, error: "Online payments are temporarily unavailable. Please contact support." }, { status: 503 });
  }

  if (isLiveGateway) {
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let rzpRes: Response;
    try {
      rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Basic ${basicAuth}` },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: `js_${ctx.user.memberCode}_${Date.now().toString().slice(-6)}`,
          notes: { userId: ctx.effectiveUserId, planCode, billingCycle: cycle, kind: "MEMBERSHIP" },
        }),
        signal: controller.signal,
      });
    } catch {
      return NextResponse.json({ ok: false, error: "Razorpay gateway did not respond. Please try again." }, { status: 504 });
    } finally {
      clearTimeout(timer);
    }
    if (!rzpRes.ok) {
      return NextResponse.json({ ok: false, error: "Razorpay gateway could not create payment order." }, { status: 502 });
    }
    const rzpJson = (await rzpRes.json()) as { id?: string };
    if (!rzpJson.id) {
      return NextResponse.json({ ok: false, error: "Razorpay gateway returned an unexpected response." }, { status: 502 });
    }
    rzpOrderId = rzpJson.id;
  }

  await db.insert(razorpayOrders).values({
    userId: ctx.effectiveUserId,
    planCode,
    billingCycle: cycle,
    kind: "MEMBERSHIP",
    customerGstin: gstCheck.value,
    razorpayOrderId: rzpOrderId,
    amountPaise,
    status: "CREATED",
  });

  return NextResponse.json({
    ok: true,
    sandboxMode: !isLiveGateway,
    razorpayKeyId: isLiveGateway ? keyId : undefined,
    orderId: rzpOrderId,
    amountPaise,
    amountInr: priceInr,
    planName: plan.name,
    billingCycle: cycle,
    customerGstin: gstCheck.value,
  });
}

export const POST = safeRoute(handlePOST);
