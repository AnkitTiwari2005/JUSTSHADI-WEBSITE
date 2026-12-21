import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import {
  dpdpConsents,
  ensureReferenceData,
  hashPasswordAsync,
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
  wantsBodyToken,
  writeAuditLog,
} from "@/lib/auth";
import { safeRoute } from "@/lib/api-safe";

/** Membership plans are a foreign-key target for every new subscription; make sure they exist (once per instance). */
let referenceDataReady: Promise<void> | null = null;

const FREE_PLAN_NEVER_EXPIRES = new Date("2099-12-31T23:59:59Z");

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

async function handlePOST(req: Request) {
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
    referenceDataReady ??= ensureReferenceData(db).catch((err) => {
      referenceDataReady = null; // retry on the next request
      throw err;
    });
    await referenceDataReady;
    const mobile = normalizeIndianMobile(d.mobile);
    const emailLower = d.email ? d.email.trim().toLowerCase() : null;

    // Per-number cap that cannot be dodged by rotating IPs.
    if (!checkRateLimit(`reg:mobile:${mobile}`, 3, 60 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many attempts for this number. Please try again later." }, { status: 429 });
    }

    const conflictMessage =
      "An account with this mobile number or email already exists. If it is yours, sign in with a mobile OTP or reset your password.";
    const dupes = await db
      .select({ id: users.id })
      .from(users)
      .where(emailLower ? or(eq(users.phoneE164, mobile), eq(users.email, emailLower)) : eq(users.phoneE164, mobile))
      .limit(1);
    if (dupes.length > 0) {
      return NextResponse.json({ ok: false, error: conflictMessage }, { status: 409 });
    }

    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const memberCode = `JS-${Date.now().toString(36).toUpperCase().slice(-5)}${suffix}`;
    const citySlug = d.city.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "new-delhi";
    const commSlug =
      COMMUNITY_CANONICAL_MAP[d.community.trim().toLowerCase()] ??
      (d.community.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "agarwal");
    const passwordHash = await hashPasswordAsync(d.password);

    // All-or-nothing: a failure in any step (e.g. a rejected DOB) must not leave an orphan user that locks the phone number.
    let newUser: typeof users.$inferSelect;
    try {
      newUser = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(users)
          .values({
            memberCode,
            phoneE164: mobile,
            email: emailLower,
            passwordHash,
            role: "MEMBER",
            accountStatus: "ACTIVE",
            officeCreated: false,
          })
          .returning();
        if (!created) throw new Error("user insert returned no row");

        await tx.insert(dpdpConsents).values({
          userId: created.id,
          consentType: "TERMS_PRIVACY",
          policyVersion: "2026-12-DPDP",
          ipHash: sha256Hex(ip),
        });

        await tx.insert(profiles).values({
          userId: created.id,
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

        await tx.insert(partnerPreferences).values({
          userId: created.id,
          preferredGender: d.gender === "groom" ? "bride" : "groom",
          ageMin: d.gender === "groom" ? 21 : 23,
          ageMax: d.gender === "groom" ? 32 : 36,
          acceptedCommunities: [commSlug],
          excludeSameGotra: true,
        });

        await tx.insert(subscriptions).values({
          userId: created.id,
          planCode: "FREE",
          billingCycle: "MONTHLY",
          status: "ACTIVE",
          endsAt: FREE_PLAN_NEVER_EXPIRES,
        });
        return created;
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        return NextResponse.json({ ok: false, error: conflictMessage }, { status: 409 });
      }
      throw err;
    }

    // The account is already committed. A failure in the steps below must not surface as an error: the person would retry and
    // be told the number already exists. Degrade instead: no OTP -> "request it again"; no session -> "please sign in".
    let otp: Awaited<ReturnType<typeof createOtpChallenge>> | null = null;
    try {
      otp = await createOtpChallenge(mobile, "register", { ip: getClientIp(req) });
    } catch (err) {
      console.error("[register] otp step failed", err instanceof Error ? err.message : err);
    }
    let session: Awaited<ReturnType<typeof createSession>> | null = null;
    try {
      session = await createSession(newUser.id, req.headers.get("user-agent") ?? "web");
      await setSessionCookie(session.rawToken, session.expiresAt);
    } catch (err) {
      console.error("[register] session step failed", err instanceof Error ? err.message : err);
      session = null;
    }
    await writeAuditLog(newUser.id, "MEMBER_REGISTER", "users", newUser.id, { createdFor: d.createdFor });

    return NextResponse.json({
      ok: true,
      user: {
        id: newUser.id,
        role: newUser.role,
        firstName: d.firstName.trim(),
        mobile,
        onboardingStage: 0,
        phoneVerified: false,
      },
      ...(session && wantsBodyToken(req) ? { sessionToken: session.rawToken } : {}),
      sessionStarted: Boolean(session),
      otpSent: Boolean(otp?.delivered),
      otpPreviewCode: otp?.previewCode,
      message: !session
        ? "Account created! Please sign in with your mobile number and password to continue."
        : otp?.delivered
        ? "Account created! Enter the OTP we sent to verify your mobile number and unlock interests and chat."
        : "Account created! We could not send the verification OTP right now — you can request it again from your dashboard.",
    });
  } catch (err) {
    console.error("[register] failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: "Could not complete registration right now." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
