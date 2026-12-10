import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { hashPassword, users } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  createOtpChallenge,
  getClientIp,
  isStaffRole,
  normalizeIndianMobile,
  readJsonBody,
  revokeAllUserSessions,
  verifyOtpChallenge,
  writeAuditLog,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = await readJsonBody<{
      action?: "request_otp" | "reset_password";
      mobile?: string;
      code?: string;
      newPassword?: string;
    }>(req);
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
      if (!checkRateLimit(`fp:ip:${ip}`, 10, 10 * 60 * 1000) || !checkRateLimit(`fp:${mobile}`, 4, 10 * 60 * 1000)) {
        return NextResponse.json({ ok: false, error: "Please wait before requesting another reset OTP." }, { status: 429 });
      }
      const [user] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
      if (!user) {
        // Uniform message to prevent phone registration enumeration
        return NextResponse.json({
          ok: true,
          message: "If an account is registered with this mobile number, a 6-digit password reset OTP has been sent.",
        });
      }
      const otp = await createOtpChallenge(mobile, "reset", { allowPreview: !isStaffRole(user.role) });
      return NextResponse.json({
        ok: true,
        otpPreviewCode: otp.previewCode,
        message: otp.previewCode
          ? `Reset OTP generated (Staging Preview): ${otp.previewCode}`
          : "If an account is registered with this mobile number, a 6-digit password reset OTP has been sent.",
      });
    }

    if (!checkRateLimit(`fpreset:ip:${ip}`, 12, 10 * 60 * 1000) || !checkRateLimit(`fpreset:${mobile}`, 6, 10 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many reset attempts. Please wait 10 minutes." }, { status: 429 });
    }

    const [user] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
    if (!user) {
      return NextResponse.json({ ok: false, error: "Invalid or expired OTP code." }, { status: 401 });
    }

    const code = (body.code ?? "").trim();
    const newPassword = body.newPassword ?? "";
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ ok: false, error: "Enter the 6-digit OTP code." }, { status: 422 });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json({ ok: false, error: "New password must be 8–128 characters." }, { status: 422 });
    }

    const valid = await verifyOtpChallenge(mobile, "reset", code);
    if (!valid) {
      return NextResponse.json({ ok: false, error: "Invalid or expired OTP code." }, { status: 401 });
    }

    await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword), updatedAt: new Date() })
      .where(eq(users.id, user.id));

    await revokeAllUserSessions(user.id);
    await writeAuditLog(user.id, "PASSWORD_RESET_REVOKE_ALL", "users", user.id);

    return NextResponse.json({
      ok: true,
      message: "Password updated cleanly and all prior sessions have been signed out.",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Password recovery error." }, { status: 400 });
  }
}
