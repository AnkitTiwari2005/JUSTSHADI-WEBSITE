import crypto, { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, gte, lt, lte, ne, or } from "drizzle-orm";
import { consultationBookings, crmLeads, platformSettings, razorpayOrders, timingSafeHexEqual } from "@justshadi/db";
import { checkRateLimit, getClientIp, getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { sandboxPaymentsAllowed, settleConsultationToken } from "@/lib/billing";
import { isUniqueViolation, jsonError } from "@/lib/guards";
import {
  ConsultationBookSchema,
  DAILY_IST_SLOTS,
  buildIstScheduleDays,
  getIstDateParts,
  isValidIstBookingDate,
} from "@/lib/consultation-slots";
import { safeRoute } from "@/lib/api-safe";
import { companyIsGstRegistered } from "@/lib/gst-invoice";
import { isGstStateCode, resolvePlaceOfSupply } from "@/lib/gst-states";

const SLOT_INDEX = "uq_consult_active_slot";
const DEFAULT_TOKEN_INR = 251;
/** An unpaid priority booking releases its slot after this long, so abandoned checkouts cannot hold capacity forever. */
const UNPAID_HOLD_MS = 30 * 60 * 1000;

function resolveTokenInr(raw: unknown): number {
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 51 && n <= 5000) return Math.round(n);
  return DEFAULT_TOKEN_INR;
}

/** Public, non-sensitive: which (date, slot) pairs are already taken, so the UI can grey them out. */
async function handleGET(req: Request) {
  if (!checkRateLimit(`consult-slots:${getClientIp(req)}`, 120, 60 * 60 * 1000)) {
    return jsonError(429, "Too many requests.");
  }
  if (!hasDatabase()) return NextResponse.json({ ok: true, taken: {}, priorityTokenInr: DEFAULT_TOKEN_INR });
  try {
    const db = getDb();
    const days = buildIstScheduleDays(14);
    const first = days[0]!.dateIso;
    const last = days[days.length - 1]!.dateIso;
    const holdCutoff = new Date(Date.now() - UNPAID_HOLD_MS);
    const [rows, [settings]] = await Promise.all([
      db
        .select({ d: consultationBookings.slotDate, t: consultationBookings.slotTime })
        .from(consultationBookings)
        .where(
          and(
            gte(consultationBookings.slotDate, first),
            lte(consultationBookings.slotDate, last),
            ne(consultationBookings.status, "CANCELLED"),
            or(
              ne(consultationBookings.priorityStatus, "PENDING"),
              ne(consultationBookings.status, "RESERVED"),
              gte(consultationBookings.createdAt, holdCutoff)
            )
          )
        ),
      db.select({ deskConfig: platformSettings.deskConfig }).from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
    ]);
    const taken: Record<string, string[]> = {};
    for (const r of rows) (taken[r.d] ??= []).push(r.t);
    const priorityTokenInr = resolveTokenInr(settings?.deskConfig?.priorityTokenInr);
    return NextResponse.json({ ok: true, taken, priorityTokenInr }, { headers: { "Cache-Control": "public, max-age=5, stale-while-revalidate=15" } });
  } catch (err) {
    console.error("[consultations] taken-slots lookup failed:", err);
    return NextResponse.json({ ok: true, taken: {}, priorityTokenInr: DEFAULT_TOKEN_INR });
  }
}

async function handlePOST(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`consult:${ip}`, 12, 60 * 60 * 1000)) {
    return jsonError(429, "Too many slot booking attempts. Please call 011-41424098 directly.");
  }

  const body = await readJsonBody<Record<string, unknown>>(req, 16 * 1024);
  if (!body) return jsonError(400, "Invalid request payload.");

  const parsed = ConsultationBookSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(422, parsed.error.issues[0]?.message ?? "Invalid slot booking details.");
  }
  const d = parsed.data;

  // A phone number cannot be used to flood the desk with reservations.
  if (!checkRateLimit(`consult-mobile:${d.mobile}`, 4, 24 * 60 * 60 * 1000)) {
    return jsonError(429, "This number has reached today's booking limit. Please call 011-41424098.");
  }

  const now = new Date();
  if (!isValidIstBookingDate(d.slotDate, now)) {
    return jsonError(422, "Please choose today or a date within the next 14 days (IST).");
  }
  const istNow = getIstDateParts(now);
  const slotDef = DAILY_IST_SLOTS.find((s) => s.label === d.slotTime);
  if (!slotDef) return jsonError(422, "Select an available IST slot time.");
  if (d.slotDate === istNow.dateIso && slotDef.istMinutes < istNow.minutesOfDay + 30) {
    return jsonError(422, "Selected IST slot has passed or is too close. Pick a later time.");
  }

  // Previously this silently "succeeded" without storing anything when the DB was down. Never confirm a booking we did not record.
  if (!hasDatabase()) {
    return jsonError(503, "Booking is temporarily unavailable. Please call 011-41424098 to reserve your slot.");
  }

  const ctx = await getSessionContext(req).catch(() => null);
  // A booking belongs to the person who made it: a family delegate's is not filed under the member.
  const bookerId = ctx?.user.id ?? null;
  const channelLabel = d.channel === "whatsapp_video" ? "WhatsApp Video" : "Phone Call";
  const topicLine = `${d.topic} (${channelLabel}) · ${d.slotDate} ${d.slotTime} IST`.slice(0, 80);
  const db = getDb();

  let pricingMode: "FREE_PROMO" | "PAID_ACTIVE" = "FREE_PROMO";
  let tokenInr = DEFAULT_TOKEN_INR;
  try {
    const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
    if (settings?.pricingMode === "PAID_ACTIVE") pricingMode = "PAID_ACTIVE";
    tokenInr = resolveTokenInr(settings?.deskConfig?.priorityTokenInr);
  } catch (err) {
    console.error("[consultations] settings lookup failed:", err);
    return jsonError(503, "Booking is temporarily unavailable. Please try again shortly.");
  }
  const tokenAmountPaise = tokenInr * 100;
  const needsPayment = d.wantsPriorityToken && pricingMode === "PAID_ACTIVE";

  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? "";
  const isLiveGateway = Boolean(keyId && keySecret);
  if (needsPayment && !isLiveGateway && !sandboxPaymentsAllowed()) {
    // Fail closed before reserving anything: no fake "sandbox" priority tokens in production.
    return jsonError(503, "Priority token payment is temporarily unavailable. Choose the free callback or call 011-41424098.");
  }

  if (d.billingState && !isGstStateCode(d.billingState)) return jsonError(422, "Select a valid billing state.");
  const billingState = resolvePlaceOfSupply({ billingState: d.billingState, profileStateSlug: ctx?.profile?.stateSlug });
  if (needsPayment && companyIsGstRegistered() && !billingState) {
    return jsonError(422, "Select your billing state for the GST invoice.");
  }

  // 1) Reserve the slot. Capacity is enforced by a partial unique index, so concurrent requests cannot both win.
  let bookingId = "";
  let bookingRef = "";
  try {
    // Release stale unpaid holds for this exact slot first, so an abandoned checkout cannot block it.
    await db
      .update(consultationBookings)
      .set({ status: "CANCELLED" })
      .where(
        and(
          eq(consultationBookings.slotDate, d.slotDate),
          eq(consultationBookings.slotTime, d.slotTime),
          eq(consultationBookings.priorityStatus, "PENDING"),
          eq(consultationBookings.status, "RESERVED"),
          lt(consultationBookings.createdAt, new Date(Date.now() - UNPAID_HOLD_MS))
        )
      );

    for (let attempt = 0; attempt < 3 && !bookingId; attempt++) {
      bookingRef = `JS-PND-${randomBytes(5).toString("hex").toUpperCase()}`;
      try {
        await db.transaction(async (tx) => {
          const messageParts = [
            `Ref: ${bookingRef}`,
            `Slot: ${d.slotDate} ${d.slotTime} IST`,
            `Channel: ${channelLabel}`,
            // "Priority" is only claimed once payment is verified (settleConsultationToken appends it).
            `Token: ${needsPayment ? `Priority ₹${tokenInr} (payment pending)` : d.wantsPriorityToken ? "Priority (launch promo ₹0)" : "Free Callback"}`,
          ];
          if (d.attachedKundliSummary) messageParts.push(`Kundli: ${d.attachedKundliSummary}`);
          if (d.notes) messageParts.push(`Notes: ${d.notes}`);

          const [lead] = await tx
            .insert(crmLeads)
            .values({
              source: d.source,
              name: d.name,
              mobile: d.mobile,
              email: d.email || null,
              city: d.city || null,
              serviceSlug: "pandit-ji-slot",
              topic: topicLine,
              message: messageParts.join(" | "),
              status: "NEW",
            })
            .returning({ id: crmLeads.id });

          const [booking] = await tx
            .insert(consultationBookings)
            .values({
              bookingRef,
              slotDate: d.slotDate,
              slotTime: d.slotTime,
              channel: d.channel,
              topic: d.topic,
              name: d.name,
              mobile: d.mobile,
              email: d.email || null,
              city: d.city || null,
              notes: d.notes || null,
              kundliSummary: d.attachedKundliSummary || null,
              wantsPriorityToken: d.wantsPriorityToken,
              priorityStatus: needsPayment ? "PENDING" : "NONE",
              leadId: lead?.id ?? null,
              userId: bookerId,
              consentAcceptedAt: new Date(),
            })
            .returning({ id: consultationBookings.id });
          bookingId = booking!.id;
        });
      } catch (err) {
        if (isUniqueViolation(err, SLOT_INDEX)) {
          return jsonError(409, "That IST slot has just been taken. Please pick another time.", { code: "SLOT_TAKEN" });
        }
        if (isUniqueViolation(err)) continue; // booking_ref collision: retry with a new reference
        throw err;
      }
    }
    if (!bookingId) return jsonError(503, "Could not reserve the slot. Please try again.");
  } catch (err) {
    console.error("[consultations] reservation failed:", err);
    return jsonError(500, "Could not reserve the slot. Please try again or call 011-41424098.");
  }

  const base = { ok: true, bookingRef, slotDate: d.slotDate, slotTime: d.slotTime, channel: d.channel, topic: d.topic };

  if (!d.wantsPriorityToken) {
    return NextResponse.json({
      ...base,
      mode: "FREE_CALLBACK",
      paymentRequired: false,
      message: "Your 15-minute slot is reserved. Our Rohini Desk will call at your selected IST time.",
    });
  }
  if (!needsPayment) {
    return NextResponse.json({
      ...base,
      mode: "FREE_PROMO_PRIORITY",
      paymentRequired: false,
      promoWaived: true,
      message: "Launch Free Mode active — priority slot reserved at ₹0!",
    });
  }

  // 2) Create the payment order. If it fails, release the slot again so it isn't held by a booking that can never be paid.
  const releaseSlot = () =>
    db
      .update(consultationBookings)
      .set({ status: "CANCELLED" })
      .where(eq(consultationBookings.id, bookingId))
      .catch((e) => console.error("[consultations] failed to release slot:", e));

  let rzpOrderId = `order_token_${randomBytes(6).toString("hex")}`;
  if (isLiveGateway) {
    try {
      const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Basic ${basicAuth}` },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          amount: tokenAmountPaise,
          currency: "INR",
          receipt: bookingRef,
          notes: { bookingRef, slotDate: d.slotDate, slotTime: d.slotTime, channel: d.channel, source: d.source, kind: "CONSULTATION_TOKEN" },
        }),
      });
      const rzpJson = (await rzpRes.json().catch(() => null)) as { id?: string } | null;
      if (!rzpRes.ok || !rzpJson?.id) throw new Error(`razorpay order failed: ${rzpRes.status}`);
      rzpOrderId = rzpJson.id;
    } catch (err) {
      console.error("[consultations] razorpay order failed:", err);
      await releaseSlot();
      return jsonError(502, "Could not initialize the priority token payment. Your slot was not held — please try again.");
    }
  }

  try {
    await db.transaction(async (tx) => {
      await tx.insert(razorpayOrders).values({
        userId: bookerId,
        planCode: "PANDIT_TOKEN",
        billingCycle: "ONCE",
        kind: "CONSULTATION_TOKEN",
        bookingRef,
        razorpayOrderId: rzpOrderId,
        amountPaise: tokenAmountPaise,
        billingState,
        status: "CREATED",
      });
      await tx.update(consultationBookings).set({ razorpayOrderId: rzpOrderId }).where(eq(consultationBookings.id, bookingId));
    });
  } catch (err) {
    console.error("[consultations] order persist failed:", err);
    await releaseSlot();
    return jsonError(500, "Could not start the priority token payment. Please try again.");
  }

  return NextResponse.json({
    ...base,
    mode: isLiveGateway ? "PRIORITY_TOKEN" : "PRIORITY_SANDBOX",
    paymentRequired: true,
    sandboxMode: !isLiveGateway,
    razorpayKeyId: isLiveGateway ? keyId : undefined,
    razorpayOrderId: rzpOrderId,
    amountInr: tokenInr,
    amountPaise: tokenAmountPaise,
    holdMinutes: UNPAID_HOLD_MS / 60000,
    message: isLiveGateway
      ? `Complete the ₹${tokenInr} Razorpay token within 30 minutes to lock guaranteed priority.`
      : "Priority slot recorded (sandbox). Complete the test payment to confirm.",
  });
}

async function handlePATCH(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`consult-pay:${ip}`, 30, 60 * 60 * 1000)) return jsonError(429, "Too many attempts.");

  const body = await readJsonBody<{
    razorpayOrderId?: unknown;
    razorpayPaymentId?: unknown;
    razorpaySignature?: unknown;
    bookingRef?: unknown;
  }>(req, 8 * 1024);
  const orderId = typeof body?.razorpayOrderId === "string" ? body.razorpayOrderId.slice(0, 80) : "";
  const bookingRef = typeof body?.bookingRef === "string" ? body.bookingRef.slice(0, 24) : "";
  if (!orderId || !bookingRef) return jsonError(400, "Missing order or booking reference.");
  if (!hasDatabase()) return jsonError(503, "Payment confirmation is temporarily unavailable.");

  const db = getDb();
  try {
    // Only orders we created for this exact booking can be confirmed.
    const [order] = await db.select().from(razorpayOrders).where(eq(razorpayOrders.razorpayOrderId, orderId)).limit(1);
    if (!order || order.kind !== "CONSULTATION_TOKEN" || order.bookingRef !== bookingRef) {
      return jsonError(404, "Unknown priority token order.");
    }

    let paymentId: string;
    const isSandboxOrder = orderId.startsWith("order_token_");
    if (isSandboxOrder) {
      if (!sandboxPaymentsAllowed()) return jsonError(400, "Invalid payment mode.");
      paymentId = `pay_tok_${randomBytes(6).toString("hex")}`;
    } else {
      const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
      if (!secret) return jsonError(503, "Payment gateway is not configured.");
      paymentId = typeof body?.razorpayPaymentId === "string" ? body.razorpayPaymentId.slice(0, 80) : "";
      const sig = typeof body?.razorpaySignature === "string" ? body.razorpaySignature.slice(0, 200) : "";
      const expected = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
      if (!paymentId || !timingSafeHexEqual(expected, sig)) {
        return jsonError(400, "Payment signature mismatch.");
      }
    }

    const result = await settleConsultationToken(db, { razorpayOrderId: orderId, paymentId });
    if (result.status === "not_found" || result.status === "wrong_kind") {
      return jsonError(409, "This priority token cannot be confirmed.");
    }
    return NextResponse.json({ ok: true, bookingRef, message: "Priority slot ₹251 token verified." });
  } catch (err) {
    console.error("[consultations] payment confirmation failed:", err);
    // The Razorpay webhook will also settle this order, so tell the client the money is safe.
    return jsonError(500, "We could not confirm the payment just now. If you were charged, your slot will be confirmed automatically within a few minutes.");
  }
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const PATCH = safeRoute(handlePATCH);
