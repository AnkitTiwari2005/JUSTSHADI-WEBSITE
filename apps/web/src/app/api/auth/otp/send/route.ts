import { after, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { users } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  deliverOtp,
  getClientIp,
  getSessionContext,
  isStaffRole,
  issueOtp,
  normalizeIndianMobile,
  otpDeliveryIsRemote,
  readJsonBody,
} from "@/lib/auth";
import { safeRoute } from "@/lib/api-safe";

const PurposeSchema = z.enum(["login", "reset", "verify"]);
const UNIFORM_MESSAGE = "If an account is registered with this mobile number, a 6-digit verification code has been sent.";

async function handlePOST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = await readJsonBody<{ mobile?: string; purpose?: string }>(req, 4 * 1024);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }
    const parsedMobile = IndianMobileSchema.safeParse(body.mobile ?? "");
    if (!parsedMobile.success) {
      return NextResponse.json({ ok: false, error: parsedMobile.error.issues[0]?.message ?? "Invalid mobile." }, { status: 422 });
    }
    const parsedPurpose = PurposeSchema.safeParse(body.purpose ?? "login");
    if (!parsedPurpose.success) {
      return NextResponse.json({ ok: false, error: "Unsupported OTP purpose." }, { status: 422 });
    }

    const mobile = normalizeIndianMobile(parsedMobile.data);
    const purpose = parsedPurpose.data;
    const ip = getClientIp(req);

    if (!checkRateLimit(`otp:ip:${ip}`, 12, 10 * 60 * 1000) || !checkRateLimit(`otp:${ip}:${purpose}:${mobile}`, 4, 5 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Please wait before requesting another OTP." }, { status: 429 });
    }

    const uniform = () =>
      NextResponse.json({ ok: true, expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(), message: UNIFORM_MESSAGE });

    const db = getDb();
    const [existing] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.phoneE164, mobile)).limit(1);

    // "verify" may only target the signed-in user's OWN number. Previously any caller could make us text any number (SMS pumping / harassment).
    if (purpose === "verify") {
      const ctx = await getSessionContext(req);
      if (!ctx || ctx.user.phoneE164 !== mobile) return uniform();
    }
    if (!existing) return uniform();

    // Staff roles must never expose console OTP previews in HTTP JSON, and cannot reset their password by SMS alone.
    if (isStaffRole(existing.role) && purpose === "reset") return uniform();

    const issued = await issueOtp(mobile, purpose, ip);
    // Throttled and undeliverable requests answer EXACTLY like unknown numbers: the response must never reveal whether
    // an account exists. (Throttling that depends on the number alone would otherwise be an enumeration oracle.)
    if (!issued) return uniform();

    const allowPreview = !isStaffRole(existing.role);
    if (otpDeliveryIsRemote()) {
      // The SMS round-trip is slow and only happens for real accounts — do it after responding so latency is uniform too.
      after(async () => {
        try {
          await deliverOtp(issued, mobile, purpose, { allowPreview });
        } catch (err) {
          console.error("[otp/send] deferred delivery failed", err instanceof Error ? err.message : err);
        }
      });
      return uniform();
    }
    const out = await deliverOtp(issued, mobile, purpose, { allowPreview });
    if (!out.delivered) return uniform();
    return NextResponse.json({
      ok: true,
      expiresAt: issued.expiresAt.toISOString(),
      otpPreviewCode: out.previewCode,
      message: out.previewCode ? `Console OTP generated (Staging Preview): ${out.previewCode}` : UNIFORM_MESSAGE,
    });
  } catch (err) {
    console.error("[otp/send] failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: "Unable to send OTP right now." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
