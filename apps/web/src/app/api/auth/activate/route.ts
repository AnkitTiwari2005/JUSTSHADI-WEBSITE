import { NextResponse } from "next/server";
import { and, eq, gt, notInArray } from "drizzle-orm";
import { dpdpConsents, hashPasswordAsync, profiles, sha256Hex, users } from "@justshadi/db";
import { passwordStrengthIssue } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { checkRateLimit, createSession, getClientIp, isStaffRole, readJsonBody, setSessionCookie, STAFF_SESSION_TTL_MS, wantsBodyToken, writeAuditLog } from "@/lib/auth";
import { safeRoute } from "@/lib/api-safe";

const NO_STORE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } as const;

async function handleGET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503, headers: NO_STORE });
  }
  const ip = getClientIp(req);
  if (!checkRateLimit(`actget:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many lookup attempts." }, { status: 429, headers: NO_STORE });
  }
  const { searchParams } = new URL(req.url);
  const rawToken = (searchParams.get("token") ?? "").trim();
  if (!rawToken || rawToken.length < 16 || rawToken.length > 200) {
    return NextResponse.json({ ok: false, error: "Missing or malformed activation token." }, { status: 400, headers: NO_STORE });
  }

  const db = getDb();
  const tokenHash = sha256Hex(rawToken);
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.activationTokenHash, tokenHash), gt(users.activationExpiresAt, new Date())))
    .limit(1);

  if (!user) {
    return NextResponse.json({ ok: false, error: "This activation link is invalid or has expired (48h window)." }, { status: 404, headers: NO_STORE });
  }
  if (wantsBodyToken(req) && isStaffRole(user.role)) {
    return NextResponse.json(
      { ok: false, error: "Staff accounts must activate and sign in on the website at /admin.", code: "STAFF_PORTAL_REQUIRED" },
      { status: 403, headers: NO_STORE }
    );
  }
  const [prof] = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);

  return NextResponse.json(
    {
      ok: true,
      firstName: prof?.firstName ?? "Member",
      communitySlug: prof?.communitySlug ?? "",
      citySlug: prof?.citySlug ?? "",
      maskedMobile: `${user.phoneE164.slice(0, 2)}XXXXXX${user.phoneE164.slice(-2)}`,
    },
    { headers: NO_STORE }
  );
}

async function handlePOST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503, headers: NO_STORE });
    }
    const ip = getClientIp(req);
    if (!checkRateLimit(`actpost:${ip}`, 10, 10 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many activation attempts. Please wait a few minutes." }, { status: 429, headers: NO_STORE });
    }
    const body = await readJsonBody<{
      token?: unknown;
      password?: unknown;
      acceptedTermsPrivacy?: unknown;
      acceptedOfficeBiodata?: unknown;
    }>(req, 8 * 1024);
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!token || token.length < 16 || token.length > 200) {
      return NextResponse.json({ ok: false, error: "Valid token and password (8–128 chars) are required." }, { status: 422, headers: NO_STORE });
    }
    const pwIssue = passwordStrengthIssue(password);
    if (pwIssue) {
      return NextResponse.json({ ok: false, error: pwIssue }, { status: 422, headers: NO_STORE });
    }
    if (body?.acceptedTermsPrivacy !== true || body?.acceptedOfficeBiodata !== true) {
      return NextResponse.json({ ok: false, error: "Please accept the DPDP privacy notice and office biodata consent." }, { status: 422, headers: NO_STORE });
    }

    const db = getDb();
    const tokenHash = sha256Hex(token);
    const isMobileClient = wantsBodyToken(req);
    if (isMobileClient) {
      const [candidate] = await db
        .select({ role: users.role })
        .from(users)
        .where(and(eq(users.activationTokenHash, tokenHash), gt(users.activationExpiresAt, new Date())))
        .limit(1);
      if (candidate && isStaffRole(candidate.role)) {
        return NextResponse.json(
          { ok: false, error: "Staff accounts must activate and sign in on the website at /admin.", code: "STAFF_PORTAL_REQUIRED" },
          { status: 403, headers: NO_STORE }
        );
      }
    }
    const passwordHash = await hashPasswordAsync(password);

    // One atomic statement consumes the token: two parallel requests can never both succeed, and suspended /
    // deletion-pending accounts can no longer be re-activated by an old link (the previous code forced ACTIVE).
    const activated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(users)
        .set({
          passwordHash,
          activationTokenHash: null,
          activationExpiresAt: null,
          // The link was delivered to this person's own number by our office, which is sufficient proof for verification.
          phoneVerifiedAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(users.activationTokenHash, tokenHash),
            gt(users.activationExpiresAt, new Date()),
            notInArray(users.accountStatus, ["SUSPENDED", "DELETION_PENDING"])
          )
        )
        .returning({ id: users.id, role: users.role });
      if (!row) return null;
      await tx.insert(dpdpConsents).values([
        { userId: row.id, consentType: "TERMS_PRIVACY", policyVersion: "2026-12-DPDP", ipHash: sha256Hex(ip) },
        { userId: row.id, consentType: "OFFICE_BIODATA", policyVersion: "2026-12-DPDP", ipHash: sha256Hex(ip) },
      ]);
      return row;
    });

    if (!activated) {
      return NextResponse.json({ ok: false, error: "Activation link expired or already used." }, { status: 404, headers: NO_STORE });
    }

    invalidateDirectoryCache();
    const session = await createSession(activated.id, req.headers.get("user-agent") ?? "web", isStaffRole(activated.role) ? { ttlMs: STAFF_SESSION_TTL_MS } : {});
    await setSessionCookie(session.rawToken, session.expiresAt);
    await writeAuditLog(activated.id, "OFFICE_ACCOUNT_ACTIVATED", "users", activated.id);

    return NextResponse.json({ ok: true, ...(wantsBodyToken(req) ? { sessionToken: session.rawToken } : {}) }, { headers: NO_STORE });
  } catch (err) {
    console.error("[activate] failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: "Activation failed." }, { status: 500, headers: NO_STORE });
  }
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
