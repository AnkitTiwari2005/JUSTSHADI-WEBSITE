import crypto, { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { crmLeads, platformSettings, razorpayOrders, timingSafeHexEqual } from "@justshadi/db";
import { checkRateLimit, getClientIp, getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import {
  ConsultationBookSchema,
  DAILY_IST_SLOTS,
  getIstDateParts,
  isValidIstBookingDate,
} from "@/lib/consultation-slots";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`consult:${ip}`, 12, 60 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: "Too many slot booking attempts. Please call 011-41424098 directly." },
      { status: 429 }
    );
  }

  const body = await readJsonBody<Record<string, unknown>>(req);
  if (!body) {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = ConsultationBookSchema.safeParse(body);
  if (!parsed.success) {
    const firstErr = parsed.error.issues[0]?.message ?? "Invalid slot booking details.";
    return NextResponse.json({ ok: false, error: firstErr }, { status: 422 });
  }

  const d = parsed.data;
  const now = new Date();
  if (!isValidIstBookingDate(d.slotDate, now)) {
    return NextResponse.json(
      { ok: false, error: "Please choose today or a date within the next 14 days (IST)." },
      { status: 422 }
    );
  }

  const istNow = getIstDateParts(now);
  const slotDef = DAILY_IST_SLOTS.find((s) => s.label === d.slotTime);
  if (d.slotDate === istNow.dateIso && slotDef && slotDef.istMinutes < istNow.minutesOfDay + 30) {
    return NextResponse.json(
      { ok: false, error: "Selected IST slot has passed or is too close. Pick a later time." },
      { status: 422 }
    );
  }

  const bookingRef = `JS-PND-${randomBytes(3).toString("hex").toUpperCase()}`;
  const ctx = await getSessionContext(req).catch(() => null);
  const channelLabel = d.channel === "whatsapp_video" ? "WhatsApp Video" : "Phone Call";
  const topicLine = `${d.topic} (${channelLabel}) · ${d.slotDate} ${d.slotTime} IST`.slice(0, 80);

  let pricingMode: "FREE_PROMO" | "PAID_ACTIVE" = "FREE_PROMO";
  if (hasDatabase()) {
    const db = getDb();
    const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
    if (settings?.pricingMode === "PAID_ACTIVE") {
      pricingMode = "PAID_ACTIVE";
    }

    const messageParts = [
      `Ref: ${bookingRef}`,
      `Slot: ${d.slotDate} ${d.slotTime} IST`,
      `Channel: ${channelLabel}`,
      `Token: ${d.wantsPriorityToken ? "Priority ₹251" : "Free Callback"}`,
    ];
    if (d.attachedKundliSummary) messageParts.push(`Kundli: ${d.attachedKundliSummary}`);
    if (d.notes) messageParts.push(`Notes: ${d.notes}`);

    await db.insert(crmLeads).values({
      source: d.source,
      name: d.name,
      mobile: d.mobile,
      email: d.email || null,
      city: d.city || null,
      serviceSlug: "pandit-ji-slot",
      topic: topicLine,
      message: messageParts.join(" | "),
      status: "NEW",
    });
  }

  if (!d.wantsPriorityToken) {
    return NextResponse.json({
      ok: true,
      bookingRef,
      mode: "FREE_CALLBACK",
      paymentRequired: false,
      slotDate: d.slotDate,
      slotTime: d.slotTime,
      channel: d.channel,
      topic: d.topic,
      message: "Your 15-minute slot is reserved. Our Rohini Desk will call at your selected IST time.",
    });
  }

  if (pricingMode === "FREE_PROMO") {
    return NextResponse.json({
      ok: true,
      bookingRef,
      mode: "FREE_PROMO_PRIORITY",
      paymentRequired: false,
      promoWaived: true,
      slotDate: d.slotDate,
      slotTime: d.slotTime,
      channel: d.channel,
      topic: d.topic,
      message: "Launch Free Mode active — priority slot reserved at ₹0!",
    });
  }

  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? "";
  const isLiveGateway = Boolean(keyId && keySecret);
  const amountPaise = 25100;
  let rzpOrderId = `order_token_${randomBytes(6).toString("hex")}`;

  if (isLiveGateway) {
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${basicAuth}` },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: bookingRef,
        notes: {
          bookingRef,
          slotDate: d.slotDate,
          slotTime: d.slotTime,
          channel: d.channel,
          source: d.source,
        },
      }),
    });
    if (!rzpRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Could not initialize Razorpay priority token order." },
        { status: 502 }
      );
    }
    const rzpJson = (await rzpRes.json()) as { id: string };
    rzpOrderId = rzpJson.id;
  }

  if (hasDatabase()) {
    await getDb().insert(razorpayOrders).values({
      userId: ctx?.effectiveUserId ?? null,
      planCode: "PANDIT_TOKEN",
      billingCycle: "ONCE",
      razorpayOrderId: rzpOrderId,
      amountPaise,
      status: "CREATED",
    });
  }

  return NextResponse.json({
    ok: true,
    bookingRef,
    mode: isLiveGateway ? "PRIORITY_TOKEN" : "PRIORITY_SANDBOX",
    paymentRequired: true,
    sandboxMode: !isLiveGateway,
    razorpayKeyId: isLiveGateway ? keyId : undefined,
    razorpayOrderId: rzpOrderId,
    amountInr: 251,
    amountPaise,
    slotDate: d.slotDate,
    slotTime: d.slotTime,
    channel: d.channel,
    topic: d.topic,
    message: isLiveGateway
      ? "Complete the ₹251 Razorpay token to lock guaranteed priority."
      : "Priority slot recorded. Our Rohini Desk will confirm your priority token cleanly on WhatsApp.",
  });
}

export async function PATCH(req: Request) {
  const body = await readJsonBody<{
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
    bookingRef?: string;
  }>(req);

  if (!body?.razorpayOrderId) {
    return NextResponse.json({ ok: false, error: "Missing order id." }, { status: 400 });
  }

  const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
  const isSandbox = body.razorpayOrderId.startsWith("order_token_");

  if (isSandbox && secret) {
    return NextResponse.json({ ok: false, error: "Invalid payment mode." }, { status: 400 });
  }

  if (!isSandbox) {
    if (!secret) {
      return NextResponse.json({ ok: false, error: "Gateway secret unavailable." }, { status: 500 });
    }
    const payId = body.razorpayPaymentId ?? "";
    const sig = body.razorpaySignature ?? "";
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${body.razorpayOrderId}|${payId}`)
      .digest("hex");
    if (!timingSafeHexEqual(expected, sig)) {
      return NextResponse.json({ ok: false, error: "Payment signature mismatch." }, { status: 400 });
    }
  }

  if (hasDatabase()) {
    const db = getDb();
    await db
      .update(razorpayOrders)
      .set({
        razorpayPaymentId: body.razorpayPaymentId || `pay_tok_${Date.now().toString(36)}`,
        status: "PAID",
      })
      .where(eq(razorpayOrders.razorpayOrderId, body.razorpayOrderId));
  }

  return NextResponse.json({
    ok: true,
    bookingRef: body.bookingRef,
    message: "Priority slot ₹251 token verified cleanly.",
  });
}
