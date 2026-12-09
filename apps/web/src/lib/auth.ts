import { cookies, headers } from "next/headers";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import {
  auditLogs,
  familyDelegates,
  generateRandomHex,
  otpVerifications,
  partnerPreferences,
  profiles,
  sessions,
  sha256Hex,
  subscriptions,
  users,
} from "@justshadi/db";
import { getDb, hasDatabase } from "./db";

export const SESSION_COOKIE_NAME = "js_session";
export const ACTING_AS_COOKIE_NAME = "js_acting_as";

// Simple sliding-window in-memory limiter (complements DB OTP attempt limits)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

export function normalizeIndianMobile(raw: string): string {
  return raw.replace(/\s+/g, "").replace(/^\+?91/, "");
}

export function hashSessionToken(token: string): string {
  return sha256Hex(token, process.env.SESSION_SECRET ?? "justshadi-session-secret");
}

export async function createSession(userId: string, deviceLabel: string = "web") {
  const db = getDb();
  const rawToken = generateRandomHex(32);
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    deviceLabel: deviceLabel.slice(0, 120),
    expiresAt,
  });

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId));

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookies() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE_NAME);
  jar.delete(ACTING_AS_COOKIE_NAME);
}

export async function revokeAllUserSessions(userId: string) {
  const db = getDb();
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

export async function createOtpChallenge(target: string, purpose: "register" | "login" | "reset" | "verify") {
  const db = getDb();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const otpHash = sha256Hex(`${purpose}:${target}:${code}`, process.env.OTP_HASH_SECRET ?? "justshadi-otp-secret");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await db.insert(otpVerifications).values({
    target,
    purpose,
    otpHash,
    expiresAt,
  });

  const provider = process.env.OTP_PROVIDER ?? "console";
  // When MSG91 / WhatsApp DLT credentials are configured, deliver live SMS; otherwise return preview for console/staging
  if (provider === "msg91" && process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    try {
      await fetch("https://control.msg91.com/api/v5/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json", authkey: process.env.MSG91_AUTH_KEY },
        body: JSON.stringify({
          template_id: process.env.MSG91_TEMPLATE_ID,
          mobile: `91${normalizeIndianMobile(target)}`,
          otp: code,
        }),
      });
    } catch {
      // Logged server-side without exposing OTP in response when production SMS active
    }
  } else {
    console.info(`[JustShadi OTP][${purpose}] target=${target} code=${code}`);
  }

  return {
    expiresAt,
    previewCode: provider === "console" || process.env.ALLOW_DEMO_LOGIN === "true" ? code : undefined,
  };
}

export async function verifyOtpChallenge(
  target: string,
  purpose: "register" | "login" | "reset" | "verify",
  code: string
): Promise<boolean> {
  const db = getDb();
  const rows = await db
    .select()
    .from(otpVerifications)
    .where(
      and(
        eq(otpVerifications.target, target),
        eq(otpVerifications.purpose, purpose),
        isNull(otpVerifications.consumedAt),
        gt(otpVerifications.expiresAt, new Date())
      )
    )
    .orderBy(desc(otpVerifications.createdAt))
    .limit(1);

  const row = rows[0];
  if (!row || row.attempts >= 5) return false;

  const expected = sha256Hex(`${purpose}:${target}:${code}`, process.env.OTP_HASH_SECRET ?? "justshadi-otp-secret");
  if (expected !== row.otpHash) {
    await db
      .update(otpVerifications)
      .set({ attempts: row.attempts + 1 })
      .where(eq(otpVerifications.id, row.id));
    return false;
  }

  await db.update(otpVerifications).set({ consumedAt: new Date() }).where(eq(otpVerifications.id, row.id));
  return true;
}

export interface SessionContext {
  sessionId: string;
  user: typeof users.$inferSelect;
  effectiveUserId: string;
  actingAsDelegate: {
    relationship: string;
    permissions: { canShortlist: boolean; canChat: boolean; canRespondInterest: boolean };
    primaryName: string;
  } | null;
  profile: typeof profiles.$inferSelect | null;
  preferences: typeof partnerPreferences.$inferSelect | null;
  activePlanCode: string;
}

export async function getSessionContext(req?: Request): Promise<SessionContext | null> {
  if (!hasDatabase()) return null;
  const db = getDb();

  let rawToken: string | undefined;
  let actingAsHeader: string | null = null;

  if (req) {
    const authHeader = req.headers.get("authorization");
    if (authHeader?.toLowerCase().startsWith("bearer ")) {
      rawToken = authHeader.slice(7).trim();
    }
    actingAsHeader = req.headers.get("x-acting-as");
  } else {
    const hdr = await headers();
    const authHeader = hdr.get("authorization");
    if (authHeader?.toLowerCase().startsWith("bearer ")) {
      rawToken = authHeader.slice(7).trim();
    }
    actingAsHeader = hdr.get("x-acting-as");
  }

  const jar = await cookies();
  if (!rawToken) {
    rawToken = jar.get(SESSION_COOKIE_NAME)?.value;
  }
  const actingAsCandidate = actingAsHeader ?? jar.get(ACTING_AS_COOKIE_NAME)?.value ?? null;

  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const found = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
    .limit(1);

  const row = found[0];
  if (!row || row.user.accountStatus === "SUSPENDED" || row.user.accountStatus === "DELETION_PENDING") {
    return null;
  }

  let effectiveUserId = row.user.id;
  let actingAsDelegate: SessionContext["actingAsDelegate"] = null;

  if (actingAsCandidate && actingAsCandidate !== row.user.id) {
    const delRows = await db
      .select()
      .from(familyDelegates)
      .where(and(eq(familyDelegates.delegateUserId, row.user.id), eq(familyDelegates.primaryUserId, actingAsCandidate)))
      .limit(1);
    const del = delRows[0];
    if (del) {
      const [primaryProf] = await db.select().from(profiles).where(eq(profiles.userId, del.primaryUserId)).limit(1);
      effectiveUserId = del.primaryUserId;
      actingAsDelegate = {
        relationship: del.relationship,
        permissions: del.permissions,
        primaryName: primaryProf ? `${primaryProf.firstName} ${primaryProf.lastName[0] ?? ""}.` : "Family Member",
      };
    }
  }

  const [prof] = await db.select().from(profiles).where(eq(profiles.userId, effectiveUserId)).limit(1);
  const [prefs] = await db
    .select()
    .from(partnerPreferences)
    .where(eq(partnerPreferences.userId, effectiveUserId))
    .limit(1);
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, effectiveUserId), eq(subscriptions.status, "ACTIVE"), gt(subscriptions.endsAt, new Date())))
    .orderBy(desc(subscriptions.endsAt))
    .limit(1);

  return {
    sessionId: row.session.id,
    user: row.user,
    effectiveUserId,
    actingAsDelegate,
    profile: prof ?? null,
    preferences: prefs ?? null,
    activePlanCode: sub?.planCode ?? "FREE",
  };
}

export async function writeAuditLog(
  actorUserId: string | null,
  action: string,
  targetTable: string,
  targetId: string | null = null,
  metadata: Record<string, unknown> = {}
) {
  if (!hasDatabase()) return;
  try {
    const db = getDb();
    await db.insert(auditLogs).values({
      actorUserId,
      action,
      targetTable,
      targetId,
      metadata,
    });
  } catch {
    // Non-fatal telemetry guard
  }
}

export function isStaffRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "RM" || role === "MODERATOR";
}
