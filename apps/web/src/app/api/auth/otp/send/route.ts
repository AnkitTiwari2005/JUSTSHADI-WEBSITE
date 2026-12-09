import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { users } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import { checkRateLimit, createOtpChallenge, normalizeIndianMobile } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = (await req.json()) as { mobile?: string; purpose?: "login" | "reset" | "verify" };
    const parsedMobile = IndianMobileSchema.safeParse(body.mobile ?? "");
    if (!parsedMobile.success) {
      return NextResponse.json({ ok: false, error: parsedMobile.error.issues[0]?.message ?? "Invalid mobile." }, { status: 422 });
    }

    const mobile = normalizeIndianMobile(parsedMobile.data);
    const purpose = body.purpose ?? "login";

    if (!checkRateLimit(`otp:${purpose}:${mobile}`, 4, 5 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Please wait before requesting another OTP." }, { status: 429 });
    }

    const db = getDb();
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.phoneE164, mobile)).limit(1);
    if (!existing && (purpose === "login" || purpose === "reset")) {
      return NextResponse.json({ ok: false, error: "No registered account found for this mobile number." }, { status: 404 });
    }

    const challenge = await createOtpChallenge(mobile, purpose);
    return NextResponse.json({
      ok: true,
      expiresAt: challenge.expiresAt.toISOString(),
      otpPreviewCode: challenge.previewCode,
      message: challenge.previewCode
        ? `Console OTP generated (Preview Mode): ${challenge.previewCode}`
        : "A 6-digit verification code has been sent via SMS.",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to send OTP." }, { status: 400 });
  }
}
