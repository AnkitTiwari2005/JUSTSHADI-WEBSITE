import { after, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { hashPasswordAsync, users } from "@justshadi/db";
import { IndianMobileSchema, passwordStrengthIssue } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  deliverOtp,
  getClientIp,
  hashIpForAudit,
  isStaffRole,
  issueOtp,
  normalizeIndianMobile,
  otpDeliveryIsRemote,
  readJsonBody,
  revokeAllUserSessions,
  verifyOtpChallenge,
  writeAuditLog,
} from "@/lib/auth";
import { safeRoute } from "@/lib/api-safe";

const UNIFORM_REQUEST_MESSAGE = "If an account is registered with this mobile number, a 6-digit password reset OTP has been sent.";

async function handlePOST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = await readJsonBody<{
      action?: "request_otp" | "reset_password";
      mobile?: string;
      code?: unknown;
      newPassword?: unknown;
    }>(req, 8 * 1024);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }

    const parsedMobile = IndianMobileSchema.safeParse(body.mobile ?? "");
    if (!parsedMobile.success) {
      return NextResponse.json({ ok: false, error: "Enter a valid 10-digit Indian mobile number." }, { status: 422 });
    }
    const mobile = normalizeIndianMobile(parsedMobile.data);
    const ip = getClientIp(req);
    const db = getDb();

    if (body.action === "request_otp" || !body.action) {
      if (!checkRateLimit(`fp:ip:${ip}`, 10, 10 * 60 * 1000) || !checkRateLimit(`fp:${ip}:${mobile}`, 4, 10 * 60 * 1000)) {
        return NextResponse.json({ ok: false, error: "Please wait before requesting another reset OTP." }, { status: 429 });
      }
      const [user] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
      // Uniform responses everywhere below prevent phone-number enumeration.
      if (!user) return NextResponse.json({ ok: true, message: UNIFORM_REQUEST_MESSAGE });
      if (isStaffRole(user.role)) {
        // Staff must not be resettable via SMS alone (SIM-swap / SS7 risk). They go through an administrator.
        await writeAuditLog(user.id, "STAFF_SMS_RESET_BLOCKED", "users", user.id, { ipHash: hashIpForAudit(ip) });
        return NextResponse.json({ ok: true, message: UNIFORM_REQUEST_MESSAGE });
      }
      const issued = await issueOtp(mobile, "reset", ip);
      if (!issued) return NextResponse.json({ ok: true, message: UNIFORM_REQUEST_MESSAGE });
      if (otpDeliveryIsRemote()) {
        // Send remote SMS after responding so latency is uniform for registered and unknown numbers.
        after(async () => {
          try {
            await deliverOtp(issued, mobile, "reset", { allowPreview: false });
          } catch (err) {
            console.error("[forgot-password] deferred delivery failed", err instanceof Error ? err.message : err);
          }
        });
        return NextResponse.json({ ok: true, message: UNIFORM_REQUEST_MESSAGE });
      }
      const out = await deliverOtp(issued, mobile, "reset", { allowPreview: true });
      if (!out.delivered) return NextResponse.json({ ok: true, message: UNIFORM_REQUEST_MESSAGE });
      return NextResponse.json({
        ok: true,
        otpPreviewCode: out.previewCode,
        message: out.previewCode ? `Reset OTP generated (Staging Preview): ${out.previewCode}` : UNIFORM_REQUEST_MESSAGE,
      });
    }

    if (!checkRateLimit(`fpreset:ip:${ip}`, 12, 10 * 60 * 1000) || !checkRateLimit(`fpreset:${ip}:${mobile}`, 6, 10 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many reset attempts. Please wait 10 minutes." }, { status: 429 });
    }

    // Validate input shape first, identically for every caller, so response codes never reveal whether the account exists.
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ ok: false, error: "Enter the 6-digit OTP code." }, { status: 422 });
    }
    const pwIssue = passwordStrengthIssue(newPassword, { mobile });
    if (pwIssue) {
      return NextResponse.json({ ok: false, error: pwIssue }, { status: 422 });
    }

    const [user] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
    const invalid = () => NextResponse.json({ ok: false, error: "Invalid or expired OTP code." }, { status: 401 });
    if (!user || isStaffRole(user.role)) return invalid();

    const valid = await verifyOtpChallenge(mobile, "reset", code);
    if (!valid) return invalid();

    await db
      .update(users)
      .set({
        passwordHash: await hashPasswordAsync(newPassword),
        failedLoginAttempts: 0,
        lockedUntil: null,
        // The OTP proves the caller controls this number; this also lets the true owner evict a number-squatter.
        phoneVerifiedAt: user.phoneVerifiedAt ?? new Date(),
        // If nobody had ever proven this number, the e-mail on file was typed by whoever created the account — not by the owner.
        ...(user.phoneVerifiedAt ? {} : { email: null }),
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await revokeAllUserSessions(user.id);
    await writeAuditLog(user.id, "PASSWORD_RESET_REVOKE_ALL", "users", user.id);

    return NextResponse.json({
      ok: true,
      message: "Password updated and all prior sessions have been signed out.",
    });
  } catch (err) {
    console.error("[forgot-password] failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: "Password recovery error." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
