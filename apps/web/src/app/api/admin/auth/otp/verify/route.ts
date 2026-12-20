import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, markPhoneVerified, readJsonBody, verifyOtpChallenge } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { adminOtpTargetKey } from "@/lib/admin-identifier";
import { finalizeAdminSession, findStaffUserByParsed, parseStaffIdentifier } from "@/lib/admin-auth";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = await readJsonBody<{ identifier?: unknown; code?: unknown }>(req, 4 * 1024);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }

    const rawId = typeof body.identifier === "string" ? body.identifier.trim() : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const parsed = parseStaffIdentifier(rawId);
    if (!parsed) {
      return NextResponse.json(
        { ok: false, error: "Enter your Staff ID, registered email, or 10-digit mobile number." },
        { status: 422 }
      );
    }
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ ok: false, error: "Enter the 6-digit Admin verification code." }, { status: 422 });
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`adminotpverify:ip:${ip}`, 15, 5 * 60 * 1000) || !checkRateLimit(`adminotpverify:${ip}:${parsed.normalized}`, 8, 5 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many incorrect attempts. Request a fresh Admin OTP." }, { status: 429 });
    }

    const user = await findStaffUserByParsed(parsed);
    if (!user) {
      return NextResponse.json({ ok: false, error: "Invalid or expired Admin OTP code." }, { status: 401 });
    }
    // Same answer for "wrong code" and "account deactivated": an outsider must not be able to learn a staff account's status.
    const ok = await verifyOtpChallenge(adminOtpTargetKey(user.id), "admin_login", code);
    if (!ok || user.accountStatus === "SUSPENDED" || user.accountStatus === "DELETION_PENDING") {
      return NextResponse.json({ ok: false, error: "Invalid or expired Admin OTP code." }, { status: 401 });
    }

    if (!user.phoneVerifiedAt) {
      await markPhoneVerified(user.id);
    }

    return await finalizeAdminSession(req, user, "LOGIN_ADMIN_OTP");
  } catch (err) {
    console.error("[admin/otp/verify] failed", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ ok: false, error: "Admin OTP verification failed." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
