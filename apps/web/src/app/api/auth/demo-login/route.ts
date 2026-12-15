import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { profiles, users } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import {
  checkRateLimit,
  createSession,
  getClientIp,
  isStagingDemoEnabled,
  readJsonBody,
  setSessionCookie,
  writeAuditLog,
} from "@/lib/auth";

const DEMO_IDENTIFIERS: Record<string, string> = {
  groom: "9000000001",
  bride: "9000000002",
  // The seeded admin preset is a development convenience only. It is NEVER available in a production build,
  // even when ALLOW_DEMO_LOGIN=true is set for a public preview.
  ...(process.env.NODE_ENV !== "production" ? { admin: "9250231375" } : {}),
};

export async function POST(req: Request) {
  if (!isStagingDemoEnabled()) {
    return NextResponse.json({ ok: false, error: "Demo access is disabled in live production." }, { status: 403 });
  }
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(`demologin:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  }

  const body = await readJsonBody<{ preset?: string }>(req);
  const mobile = typeof body?.preset === "string" && Object.hasOwn(DEMO_IDENTIFIERS, body.preset) ? DEMO_IDENTIFIERS[body.preset] : undefined;
  if (!mobile) {
    return NextResponse.json({ ok: false, error: "Unsupported staging demo preset." }, { status: 422 });
  }

  const db = getDb();
  const [u] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
  if (!u || u.accountStatus !== "ACTIVE") {
    return NextResponse.json({ ok: false, error: "Demo account not seeded yet." }, { status: 404 });
  }

  const [prof] = await db.select().from(profiles).where(eq(profiles.userId, u.id)).limit(1);
  const session = await createSession(u.id, req.headers.get("user-agent") ?? "staging-demo");
  await setSessionCookie(session.rawToken, session.expiresAt);
  await writeAuditLog(u.id, "STAGING_DEMO_LOGIN", "users", u.id, { preset: body?.preset });

  return NextResponse.json({
    ok: true,
    user: {
      id: u.id,
      role: u.role,
      firstName: prof?.firstName ?? (u.role === "SUPER_ADMIN" ? "Rohini Admin" : "Member"),
      onboardingStage: prof?.onboardingStage ?? 0,
    },
  });
}
