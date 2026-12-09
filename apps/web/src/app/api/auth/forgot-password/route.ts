import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { hashPassword, users } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  createOtpChallenge,
  normalizeIndianMobile,
  revokeAllUserSessions,
  verifyOtpChallenge,
  writeAuditLog,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = (await req.json()) as {
      action?: "request_otp" | "reset_password";
      mobile?: string;
      code?: string;
      newPassword?: string;
    };

    const parsedMobile = IndianMobileSchema.safeParse(body.mobile ?? "");
    if (!parsedMobile.success) {
      return NextResponse.json({ ok: false, error: "Enter a valid 10-digit Indian mobile number." }, { status: 422 });
    }
    const mobile = normalizeIndianMobile(parsedMobile.data);
    const db = getDb();

    const [user] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
    if (!user) {
      return NextResponse.json({ ok: false, error: "No account is registered with this mobile number." }, { status: 404 });
    }

    if (body.action === "request_otp" || !body.action) {
      if (!checkRateLimit(`fp:${mobile}`, 4, 10 * 60 * 1000)) {
        return NextResponse.json({ ok: false, error: "Please wait before requesting another reset OTP." }, { status: 429 });
      }
      const otp = await createOtpChallenge(mobile, "reset");
      return NextResponse.json({
        ok: true,
        otpPreviewCode: otp.previewCode,
        message: otp.previewCode
          ? `Reset OTP generated (Preview Mode): ${otp.previewCode}`
          : "6-digit password reset OTP sent to your mobile.",
      });
    }

    const code = (body.code ?? "").trim();
    const newPassword = body.newPassword ?? "";
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ ok: false, error: "Enter the 6-digit OTP code." }, { status: 422 });
    }
    if (newPassword.length < 8) {
      return NextResponse.json({ ok: false, error: "New password must be at least 8 characters." }, { status: 422 });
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
