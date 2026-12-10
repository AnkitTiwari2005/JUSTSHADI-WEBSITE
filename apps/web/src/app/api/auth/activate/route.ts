import { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { dpdpConsents, hashPassword, profiles, sha256Hex, users } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import { checkRateLimit, createSession, getClientIp, readJsonBody, setSessionCookie, writeAuditLog } from "@/lib/auth";

export async function GET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ip = getClientIp(req);
  if (!checkRateLimit(`actget:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many lookup attempts." }, { status: 429 });
  }
  const { searchParams } = new URL(req.url);
  const rawToken = (searchParams.get("token") ?? "").trim();
  if (!rawToken || rawToken.length < 16) {
    return NextResponse.json({ ok: false, error: "Missing or malformed activation token." }, { status: 400 });
  }

  const db = getDb();
  const tokenHash = sha256Hex(rawToken);
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.activationTokenHash, tokenHash), gt(users.activationExpiresAt, new Date())))
    .limit(1);

  if (!user) {
    return NextResponse.json({ ok: false, error: "This activation link is invalid or has expired (48h window)." }, { status: 404 });
  }
  const [prof] = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);

  return NextResponse.json({
    ok: true,
    firstName: prof?.firstName ?? "Member",
    communitySlug: prof?.communitySlug ?? "",
    citySlug: prof?.citySlug ?? "",
    maskedMobile: `${user.phoneE164.slice(0, 2)}XXXXXX${user.phoneE164.slice(-2)}`,
  });
}

export async function POST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
    }
    const ip = getClientIp(req);
    if (!checkRateLimit(`actpost:${ip}`, 10, 10 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many activation attempts. Please wait a few minutes." }, { status: 429 });
    }
    const body = await readJsonBody<{
      token?: string;
      password?: string;
      acceptedTermsPrivacy?: boolean;
      acceptedOfficeBiodata?: boolean;
    }>(req);
    if (!body?.token || !body.password || body.password.length < 8 || body.password.length > 128) {
      return NextResponse.json({ ok: false, error: "Valid token and password (8–128 chars) are required." }, { status: 422 });
    }
    if (!body.acceptedTermsPrivacy || !body.acceptedOfficeBiodata) {
      return NextResponse.json({ ok: false, error: "Please accept the DPDP privacy notice and office biodata consent." }, { status: 422 });
    }

    const db = getDb();
    const tokenHash = sha256Hex(body.token.trim());
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.activationTokenHash, tokenHash), gt(users.activationExpiresAt, new Date())))
      .limit(1);

    if (!user) {
      return NextResponse.json({ ok: false, error: "Activation link expired or already used." }, { status: 404 });
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(body.password),
        activationTokenHash: null,
        activationExpiresAt: null,
        accountStatus: "ACTIVE",
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await db.insert(dpdpConsents).values([
      { userId: user.id, consentType: "TERMS_PRIVACY", policyVersion: "2026-12-DPDP", ipHash: sha256Hex(ip) },
      { userId: user.id, consentType: "OFFICE_BIODATA", policyVersion: "2026-12-DPDP", ipHash: sha256Hex(ip) },
    ]);

    const session = await createSession(user.id, req.headers.get("user-agent") ?? "web");
    await setSessionCookie(session.rawToken, session.expiresAt);
    await writeAuditLog(user.id, "OFFICE_ACCOUNT_ACTIVATED", "users", user.id);

    return NextResponse.json({ ok: true, sessionToken: session.rawToken });
  } catch {
    return NextResponse.json({ ok: false, error: "Activation failed." }, { status: 400 });
  }
}
