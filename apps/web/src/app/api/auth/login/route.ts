import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import {
  getDummyPasswordHash,
  hashPasswordAsync,
  passwordNeedsRehash,
  profiles,
  users,
  verifyPasswordAsync,
} from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  createSession,
  formatSessionDisplayName,
  getClientIp,
  isStaffRole,
  normalizeIndianMobile,
  readJsonBody,
  setSessionCookie,
  wantsBodyToken,
  writeAuditLog,
} from "@/lib/auth";
import { safeRoute } from "@/lib/api-safe";

const MAX_FAILED_ATTEMPTS = 8;
const LOCK_MINUTES = 15;
/** Member codes look like JS-XXXXXXXX. Real emails/phones never match this shape. */
const MEMBER_CODE_RE = /^js[-_][a-z0-9]{6,}$/i;

async function handlePOST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const body = await readJsonBody<{ identifier?: unknown; password?: unknown }>(req, 8 * 1024);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }
    const rawId = typeof body.identifier === "string" ? body.identifier.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!rawId || !password || rawId.length > 160 || password.length > 128) {
      return NextResponse.json({ ok: false, error: "Mobile/email and password are required." }, { status: 422 });
    }

    const isEmail = rawId.includes("@");
    if (!isEmail && MEMBER_CODE_RE.test(rawId)) {
      return NextResponse.json(
        { ok: false, error: "Sign in with your registered mobile number or email address—never Member IDs." },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`pwlogin:ip:${ip}`, 25, 10 * 60 * 1000) || !checkRateLimit(`pwlogin:${ip}:${rawId.toLowerCase()}`, 10, 10 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many sign-in attempts. Wait 10 minutes or use Mobile OTP." }, { status: 429 });
    }

    const db = getDb();
    const target = isEmail ? rawId.toLowerCase() : normalizeIndianMobile(rawId);

    const [u] = await db
      .select()
      .from(users)
      .where(isEmail ? eq(users.email, target) : eq(users.phoneE164, target))
      .limit(1);

    // Per-account lockout that holds across instances. OTP login stays available, so the owner is never locked out entirely.
    if (u?.lockedUntil && u.lockedUntil.getTime() > Date.now()) {
      return NextResponse.json(
        { ok: false, error: "Too many failed attempts. Try again in a few minutes or sign in with a Mobile OTP." },
        { status: 429 }
      );
    }

    // Always burn one scrypt computation so response time does not reveal whether the account exists.
    const passwordOk = await verifyPasswordAsync(password, u?.passwordHash ?? (await getDummyPasswordHash()));
    if (!u || !u.passwordHash || !passwordOk) {
      if (u) {
        await db
          .update(users)
          .set({
            failedLoginAttempts: sql`CASE WHEN ${users.failedLoginAttempts} + 1 >= ${MAX_FAILED_ATTEMPTS} THEN 0 ELSE ${users.failedLoginAttempts} + 1 END`,
            lockedUntil: sql`CASE WHEN ${users.failedLoginAttempts} + 1 >= ${MAX_FAILED_ATTEMPTS} THEN now() + (${LOCK_MINUTES} * interval '1 minute') ELSE ${users.lockedUntil} END`,
          })
          .where(eq(users.id, u.id));
      } else {
        // Burn a matching no-op indexed write so remote-DB latency cannot reveal account existence.
        await db
          .update(users)
          .set({ failedLoginAttempts: 0 })
          .where(eq(users.id, "00000000-0000-0000-0000-000000000000"));
      }
      return NextResponse.json({ ok: false, error: "Incorrect mobile/email or password." }, { status: 401 });
    }
    if (u.accountStatus === "SUSPENDED" || u.accountStatus === "DELETION_PENDING") {
      return NextResponse.json({ ok: false, error: "Account is deactivated or suspended." }, { status: 403 });
    }

    // Staff operators have a dedicated portal (/admin) and may never sign in through the normal member form.
    if (isStaffRole(u.role)) {
      await writeAuditLog(u.id, "MEMBER_LOGIN_STAFF_BLOCKED", "users", u.id, { role: u.role });
      return NextResponse.json(
        { ok: false, error: "Staff accounts must sign in at /admin.", code: "STAFF_PORTAL_REQUIRED" },
        { status: 403 }
      );
    }

    // Transparently upgrade legacy scrypt parameters on successful login.
    const upgrade = passwordNeedsRehash(u.passwordHash) ? { passwordHash: await hashPasswordAsync(password) } : {};
    await db
      .update(users)
      .set({ failedLoginAttempts: 0, lockedUntil: null, ...upgrade })
      .where(eq(users.id, u.id));

    const [prof] = await db.select().from(profiles).where(eq(profiles.userId, u.id)).limit(1);
    const session = await createSession(u.id, req.headers.get("user-agent") ?? "web");
    await setSessionCookie(session.rawToken, session.expiresAt);
    await writeAuditLog(u.id, "LOGIN_PASSWORD", "users", u.id, { role: u.role });

    return NextResponse.json({
      ok: true,
      ...(wantsBodyToken(req) ? { sessionToken: session.rawToken } : {}),
      user: {
        id: u.id,
        role: u.role,
        firstName: formatSessionDisplayName(u.role, prof?.firstName),
        mobile: u.phoneE164,
        onboardingStage: prof?.onboardingStage ?? 0,
        phoneVerified: Boolean(u.phoneVerifiedAt),
      },
    });
  } catch (err) {
    console.error("[login] failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: "Sign in failed. Please try again." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
