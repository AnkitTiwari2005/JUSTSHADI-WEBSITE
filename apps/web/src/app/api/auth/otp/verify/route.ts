import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { profiles, users } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  createSession,
  getClientIp,
  isStaffRole,
  markPhoneVerified,
  normalizeIndianMobile,
  readJsonBody,
  setSessionCookie,
  verifyOtpChallenge,
  wantsBodyToken,
  writeAuditLog,
} from "@/lib/auth";

const VerifyPurposeSchema = z.enum(["register", "login", "verify"]);

export async function POST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = await readJsonBody<{ mobile?: string; code?: string; purpose?: string }>(req, 4 * 1024);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }
    const parsedMobile = IndianMobileSchema.safeParse(body.mobile ?? "");
    if (!parsedMobile.success) {
      return NextResponse.json({ ok: false, error: "Valid 10-digit Indian mobile number is required." }, { status: 422 });
    }
    const parsedPurpose = VerifyPurposeSchema.safeParse(body.purpose ?? "login");
    if (!parsedPurpose.success) {
      return NextResponse.json({ ok: false, error: "Invalid verification purpose." }, { status: 422 });
    }

    const mobile = normalizeIndianMobile(parsedMobile.data);
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const purpose = parsedPurpose.data;
    const ip = getClientIp(req);

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ ok: false, error: "Enter the 6-digit verification code." }, { status: 422 });
    }
    if (!checkRateLimit(`otpverify:ip:${ip}`, 15, 5 * 60 * 1000) || !checkRateLimit(`otpverify:${mobile}`, 8, 5 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many incorrect attempts. Please request a fresh OTP." }, { status: 429 });
    }

    const ok = await verifyOtpChallenge(mobile, purpose, code);
    if (!ok) {
      return NextResponse.json({ ok: false, error: "Invalid or expired OTP code." }, { status: 401 });
    }

    const db = getDb();
    const [u] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
    if (!u) {
      return NextResponse.json({ ok: false, error: "Invalid or expired OTP code." }, { status: 401 });
    }
    if (u.accountStatus === "SUSPENDED" || u.accountStatus === "DELETION_PENDING") {
      return NextResponse.json({ ok: false, error: "This account is currently suspended or pending deletion." }, { status: 403 });
    }

    // A correct OTP is proof of control of this mobile number: persist it (this used to be a no-op).
    await markPhoneVerified(u.id);

    if (purpose === "verify") {
      await writeAuditLog(u.id, "PHONE_VERIFIED", "users", u.id);
      return NextResponse.json({ ok: true, verified: true, message: "Mobile verified successfully." });
    }

    if (isStaffRole(u.role)) {
      return NextResponse.json(
        { ok: false, error: "Staff accounts must authenticate using Email/Mobile + Password." },
        { status: 403 }
      );
    }

    const [prof] = await db.select().from(profiles).where(eq(profiles.userId, u.id)).limit(1);
    const session = await createSession(u.id, req.headers.get("user-agent") ?? "web");
    await setSessionCookie(session.rawToken, session.expiresAt);
    await writeAuditLog(u.id, "LOGIN_OTP", "users", u.id, { purpose });

    return NextResponse.json({
      ok: true,
      verified: true,
      ...(wantsBodyToken(req) ? { sessionToken: session.rawToken } : {}),
      user: {
        id: u.id,
        role: u.role,
        firstName: prof?.firstName ?? "Member",
        mobile: u.phoneE164,
        onboardingStage: prof?.onboardingStage ?? 0,
        phoneVerified: true,
      },
    });
  } catch (err) {
    console.error("[otp/verify] failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: "OTP verification failed." }, { status: 500 });
  }
}
