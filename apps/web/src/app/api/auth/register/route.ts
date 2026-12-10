import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import {
  dpdpConsents,
  hashPassword,
  partnerPreferences,
  profiles,
  sha256Hex,
  subscriptions,
  users,
} from "@justshadi/db";
import { COMMUNITY_CANONICAL_MAP, Stage0RegisterSchema } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  createOtpChallenge,
  createSession,
  getClientIp,
  normalizeIndianMobile,
  readJsonBody,
  setSessionCookie,
  writeAuditLog,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const ip = getClientIp(req);
    if (!checkRateLimit(`reg:${ip}`, 10, 10 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
    }

    const body = await readJsonBody<Record<string, unknown>>(req);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }
    const parsed = Stage0RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 422 }
      );
    }

    const d = parsed.data;
    const db = getDb();
    const mobile = normalizeIndianMobile(d.mobile);
    const emailLower = d.email ? d.email.trim().toLowerCase() : null;

    const dupes = await db
      .select({ id: users.id })
      .from(users)
      .where(emailLower ? or(eq(users.phoneE164, mobile), eq(users.email, emailLower)) : eq(users.phoneE164, mobile))
      .limit(1);

    if (dupes.length > 0) {
      return NextResponse.json(
        { ok: false, error: "An account with this mobile number or email already exists. Please sign in or reset password." },
        { status: 409 }
      );
    }

    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const memberCode = `JS-${Date.now().toString(36).toUpperCase().slice(-5)}${suffix}`;
    const citySlug = d.city.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "new-delhi";
    const commSlug =
      COMMUNITY_CANONICAL_MAP[d.community.trim().toLowerCase()] ??
      (d.community.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "agarwal");

    const [newUser] = await db
      .insert(users)
      .values({
        memberCode,
        phoneE164: mobile,
        email: emailLower,
        passwordHash: hashPassword(d.password),
        role: "MEMBER",
        accountStatus: "ACTIVE",
        officeCreated: false,
      })
      .returning();

    if (!newUser) {
      return NextResponse.json({ ok: false, error: "Could not create user." }, { status: 500 });
    }

    await db.insert(dpdpConsents).values({
      userId: newUser.id,
      consentType: "TERMS_PRIVACY",
      policyVersion: "2026-12-DPDP",
      ipHash: sha256Hex(ip),
    });

    await db.insert(profiles).values({
      userId: newUser.id,
      createdFor: d.createdFor,
      gender: d.gender,
      firstName: d.firstName.trim(),
      lastName: d.lastName.trim(),
      dob: d.dob,
      religion: commSlug === "jain" ? "jain" : "hindu",
      communitySlug: commSlug,
      citySlug,
      metroCluster: ["delhi", "new-delhi", "rohini", "gurugram", "gurgaon", "noida", "faridabad", "ghaziabad"].includes(citySlug)
        ? "delhi-ncr"
        : undefined,
      countryCode: "IN",
      onboardingStage: 0,
      profileCompletionPct: 25,
      hideEmployerPublicly: true,
    });

    await db.insert(partnerPreferences).values({
      userId: newUser.id,
      preferredGender: d.gender === "groom" ? "bride" : "groom",
      ageMin: d.gender === "groom" ? 21 : 23,
      ageMax: d.gender === "groom" ? 32 : 36,
      acceptedCommunities: [commSlug],
      excludeSameGotra: true,
    });

    await db.insert(subscriptions).values({
      userId: newUser.id,
      planCode: "FREE",
      billingCycle: "MONTHLY",
      status: "ACTIVE",
      endsAt: new Date("2030-12-31T23:59:59Z"),
    });

    const otp = await createOtpChallenge(mobile, "register");
    const session = await createSession(newUser.id, req.headers.get("user-agent") ?? "web");
    await setSessionCookie(session.rawToken, session.expiresAt);
    await writeAuditLog(newUser.id, "MEMBER_REGISTER", "users", newUser.id, { createdFor: d.createdFor });

    return NextResponse.json({
      ok: true,
      user: {
        id: newUser.id,
        role: newUser.role,
        firstName: d.firstName.trim(),
        mobile,
        onboardingStage: 0,
      },
      sessionToken: session.rawToken,
      otpPreviewCode: otp.previewCode,
      message: "Account created in under 45 seconds! Verify your mobile OTP anytime or start browsing matches.",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not complete registration right now." }, { status: 500 });
  }
}
