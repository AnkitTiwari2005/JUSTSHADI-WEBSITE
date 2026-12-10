import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { profiles, users, verifyPassword } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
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
    const body = await readJsonBody<{ identifier?: string; password?: string }>(req);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }
    const rawId = (body.identifier ?? "").trim();
    const password = body.password ?? "";

    if (!rawId || !password) {
      return NextResponse.json({ ok: false, error: "Mobile/email and password are required." }, { status: 422 });
    }

    if (/^js[-_0-9]/i.test(rawId)) {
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
    const isEmail = rawId.includes("@");
    const target = isEmail ? rawId.toLowerCase() : normalizeIndianMobile(rawId);

    const [u] = await db
      .select()
      .from(users)
      .where(isEmail ? eq(users.email, target) : eq(users.phoneE164, target))
      .limit(1);

    if (!u || !u.passwordHash || !verifyPassword(password, u.passwordHash)) {
      return NextResponse.json({ ok: false, error: "Incorrect mobile/email or password." }, { status: 401 });
    }
    if (u.accountStatus === "SUSPENDED" || u.accountStatus === "DELETION_PENDING") {
      return NextResponse.json({ ok: false, error: "Account is deactivated or suspended." }, { status: 403 });
    }

    const [prof] = await db.select().from(profiles).where(eq(profiles.userId, u.id)).limit(1);
    const session = await createSession(u.id, req.headers.get("user-agent") ?? "web");
    await setSessionCookie(session.rawToken, session.expiresAt);
    await writeAuditLog(u.id, "LOGIN_PASSWORD", "users", u.id, { role: u.role });

    return NextResponse.json({
      ok: true,
      sessionToken: session.rawToken,
      user: {
        id: u.id,
        role: u.role,
        firstName: prof?.firstName ?? (u.role === "SUPER_ADMIN" ? "Rohini Admin" : "Member"),
        mobile: u.phoneE164,
        onboardingStage: prof?.onboardingStage ?? 0,
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Sign in failed." }, { status: 400 });
  }
}
