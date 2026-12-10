import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { users } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  createOtpChallenge,
  getClientIp,
  isStaffRole,
  normalizeIndianMobile,
  readJsonBody,
} from "@/lib/auth";

const PurposeSchema = z.enum(["login", "reset", "verify"]);

export async function POST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = await readJsonBody<{ mobile?: string; purpose?: string }>(req);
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

    if (!checkRateLimit(`otp:ip:${ip}`, 12, 10 * 60 * 1000) || !checkRateLimit(`otp:${purpose}:${mobile}`, 4, 5 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Please wait before requesting another OTP." }, { status: 429 });
    }

    const db = getDb();
    const [existing] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.phoneE164, mobile)).limit(1);
    if (!existing && (purpose === "login" || purpose === "reset")) {
      // Uniform response avoids confirming whether a given mobile is registered
      return NextResponse.json({
        ok: true,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        message: "If an account is registered with this mobile number, a 6-digit verification code has been sent.",
      });
    }

    // Staff roles must never expose console OTP previews in HTTP JSON
    const allowPreview = existing ? !isStaffRole(existing.role) : true;
    const challenge = await createOtpChallenge(mobile, purpose, { allowPreview });

    return NextResponse.json({
      ok: true,
      expiresAt: challenge.expiresAt.toISOString(),
      otpPreviewCode: challenge.previewCode,
      message: challenge.previewCode
        ? `Console OTP generated (Staging Preview): ${challenge.previewCode}`
        : "If an account is registered with this mobile number, a 6-digit verification code has been sent.",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to send OTP right now." }, { status: 400 });
  }
}
