import crypto from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { and, desc, eq, gt, gte, isNull, sql } from "drizzle-orm";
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
  timingSafeHexEqual,
  users,
} from "@justshadi/db";
import { normalizeIndianMobile as normalizeMobileShared } from "@justshadi/shared";
import { getDb, hasDatabase } from "./db";
import { publicName } from "@justshadi/shared";

export const SESSION_COOKIE_NAME = "js_session";
export const ACTING_AS_COOKIE_NAME = "js_acting_as";
const ACTING_AS_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Staff sessions are short: a stolen or forgotten admin session must not stay valid for a month. */
export const STAFF_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

/**
 * In-process sliding-window-counter rate limiter.
 *
 * Improvements over the previous fixed window:
 *  - the effective window slides (current + weighted previous window), so a burst straddling a boundary
 *    cannot double the limit;
 *  - when the table is full we evict expired entries, then the OLDEST entries, instead of `clear()`-ing
 *    every bucket (which let an attacker reset everyone's limits by flooding unique keys);
 *  - keys are length-capped so oversized identifiers cannot exhaust memory.
 *
 * LIMITATION: state is per server instance. On multi-instance/serverless deployments use it as a
 * first line of defence only; security-critical limits (OTP, login lockout) are additionally enforced in
 * the database (see `createOtpChallenge` and `users.failedLoginAttempts`).
 */
const MAX_RATE_BUCKETS = 20000;
const MAX_KEY_LENGTH = 200;
interface RateBucket {
  windowStart: number;
  count: number;
  prevCount: number;
  windowMs: number;
}
const rateBuckets = new Map<string, RateBucket>();

function evictRateBuckets(now: number) {
  for (const [k, v] of rateBuckets) {
    if (now - v.windowStart >= v.windowMs * 2) rateBuckets.delete(k);
  }
  if (rateBuckets.size <= MAX_RATE_BUCKETS) return;
  // Map preserves insertion order: drop the oldest 20% rather than wiping everything.
  let toDrop = Math.ceil(rateBuckets.size * 0.2);
  for (const k of rateBuckets.keys()) {
    if (toDrop-- <= 0) break;
    rateBuckets.delete(k);
  }
}

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const safeKey = key.length > MAX_KEY_LENGTH ? `h:${sha256Hex(key)}` : key;
  if (rateBuckets.size >= MAX_RATE_BUCKETS) evictRateBuckets(now);

  let b = rateBuckets.get(safeKey);
  if (!b) {
    b = { windowStart: now, count: 0, prevCount: 0, windowMs };
    rateBuckets.set(safeKey, b);
  }
  const elapsed = now - b.windowStart;
  if (elapsed >= windowMs) {
    b.prevCount = elapsed >= windowMs * 2 ? 0 : b.count;
    b.count = 0;
    b.windowStart = elapsed >= windowMs * 2 ? now : b.windowStart + windowMs;
  }
  const weight = Math.max(0, 1 - (now - b.windowStart) / windowMs);
  const estimated = b.count + b.prevCount * weight;
  if (estimated >= maxRequests) return false;
  b.count += 1;
  return true;
}

/** Test helper: clears all in-memory limiter state. */
export function __resetRateLimitsForTests() {
  rateBuckets.clear();
}

function looksLikeIp(value: string): boolean {
  return /^[0-9a-fA-F:.]{3,45}$/.test(value) && (value.includes(".") || value.includes(":"));
}

/**
 * Resolves the client IP using headers a trusted edge sets, in order of trust:
 * Vercel / Cloudflare dedicated headers, `x-real-ip`, then the entry of `x-forwarded-for` that is
 * `TRUSTED_PROXY_HOPS` (default 1) from the right — NOT the left-most value, which any client can spoof.
 */
export function getClientIp(req: Request): string {
  const h = req.headers;
  const direct = h.get("x-vercel-forwarded-for") ?? h.get("cf-connecting-ip") ?? h.get("x-real-ip");
  const first = direct?.split(",")[0]?.trim();
  if (first && looksLikeIp(first)) return first;
  const fwd = h.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",").map((p) => p.trim()).filter(Boolean);
    const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? "1") || 1);
    const candidate = parts[Math.max(0, parts.length - hops)];
    if (candidate && looksLikeIp(candidate)) return candidate;
  }
  return "unknown";
}

/**
 * Reads a JSON object body with a hard size cap (default 256 KB) so oversized payloads are rejected
 * before they are buffered and parsed.
 */
export async function readJsonBody<T extends Record<string, unknown>>(
  req: Request,
  maxBytes: number = 256 * 1024
): Promise<T | null> {
  try {
    const declared = Number(req.headers.get("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > maxBytes) return null;
    // Stream with a hard cap so a chunked upload with no Content-Length cannot make us buffer an unbounded body.
    const reader = req.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
    const text = new TextDecoder().decode(Buffer.concat(chunks));
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

/** True only for clients that explicitly identify as the native mobile app (they need the bearer token in the body). */
export function wantsBodyToken(req: Request): boolean {
  return req.headers.get("x-client-type")?.toLowerCase() === "mobile";
}

function siteHostname(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Demo logins (including the seeded admin preset) are only ever allowed outside production, or in a
 * non-production-host deployment that EXPLICITLY sets ALLOW_DEMO_LOGIN=true. A production hostname
 * (justshadi.in and any subdomain) always wins, regardless of trailing slashes or casing.
 */
export function isStagingDemoEnabled(): boolean {
  const host = siteHostname();
  if (host === "justshadi.in" || host.endsWith(".justshadi.in")) return false;
  if (process.env.NODE_ENV !== "production") return true;
  return process.env.ALLOW_DEMO_LOGIN === "true";
}

/** Single shared implementation (see packages/shared) — fixes the `9198765432` leading-91 bug. */
export function normalizeIndianMobile(raw: string): string {
  return normalizeMobileShared(raw);
}

/** Keyed, truncated hash of an IP for audit rows (raw IPs must not end up in exportable logs). */
export function hashIpForAudit(ip: string): string {
  return sha256Hex(`auditip:${ip}`, getOtpSecret() ?? getSessionSecret()).slice(0, 32);
}

export function isLiveProductionHost(): boolean {
  const host = siteHostname();
  return host === "justshadi.in" || host.endsWith(".justshadi.in");
}

export function formatSessionDisplayName(role: string, profileFirstName?: string | null): string {
  if (profileFirstName && profileFirstName.trim()) return profileFirstName.trim();
  if (role === "SUPER_ADMIN") return "Rohini Super Admin";
  if (role === "RM") return "Relationship Manager";
  if (role === "MODERATOR") return "Studio Moderator";
  return "Member";
}

export function isPhoneVerificationRequired(): boolean {
  return process.env.REQUIRE_PHONE_VERIFICATION !== "false";
}

function getSessionSecret(): string | undefined {
  return process.env.SESSION_SECRET || undefined;
}

function getOtpSecret(): string | undefined {
  return process.env.OTP_HASH_SECRET || undefined;
}

export function hashSessionToken(token: string): string {
  return sha256Hex(token, getSessionSecret());
}

export async function createSession(userId: string, deviceLabel: string = "web", opts: { ttlMs?: number } = {}) {
  const db = getDb();
  const rawToken = generateRandomHex(32);
  const tokenHash = hashSessionToken(rawToken);
  const ttlMs = opts.ttlMs && opts.ttlMs > 0 ? opts.ttlMs : 30 * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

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
    secure: process.env.NODE_ENV === "production" || (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://"),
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

export type OtpPurpose = "register" | "login" | "reset" | "verify" | "admin_login";

export interface OtpChallengeResult {
  expiresAt: Date;
  previewCode?: string;
  /** False when the SMS could not be handed to a provider (misconfiguration, provider error, timeout). */
  delivered: boolean;
  /** True when a database-backed per-number limit was hit; the caller should answer 429. */
  throttled: boolean;
}

/** Short GLOBAL cooldown (any requester) — bounds SMS-bombing without letting one caller block the owner for long. */
const OTP_GLOBAL_COOLDOWN_MS = 10 * 1000;
/** Per-requester (IP) cooldown for the same target+purpose. */
const OTP_IP_COOLDOWN_MS = 30 * 1000;
/** Hourly caps. Per-IP is tight; the global ones are generous so a single anonymous caller cannot exhaust the owner's budget. */
const OTP_MAX_PER_IP_PER_HOUR = 3;
const OTP_MAX_PER_PURPOSE_PER_HOUR = 12;
const OTP_MAX_PER_TARGET_PER_HOUR = 24;

export interface IssuedOtp {
  id: string;
  code: string;
  expiresAt: Date;
}

/** Applies DB-backed throttles and stores a fresh challenge. Does NOT send anything. Returns null when throttled. */
export async function issueOtp(
  target: string,
  purpose: OtpPurpose,
  ip?: string
): Promise<IssuedOtp | null> {
  const db = getDb();
  const now = Date.now();
  const expiresAt = new Date(now + 10 * 60 * 1000);
  const ipHash = ip ? sha256Hex(`otpip:${ip}`, getOtpSecret() ?? getSessionSecret()).slice(0, 32) : null;

  // Database-backed throttles: these hold across serverless instances and cannot be reset by flooding.
  const recent = await db
    .select({ createdAt: otpVerifications.createdAt, purpose: otpVerifications.purpose, ipHash: otpVerifications.ipHash })
    .from(otpVerifications)
    .where(and(eq(otpVerifications.target, target), gte(otpVerifications.createdAt, new Date(now - 60 * 60 * 1000))))
    .orderBy(desc(otpVerifications.createdAt));
  const samePurpose = recent.filter((r) => r.purpose === purpose);
  const lastSame = samePurpose[0];
  const sameIp = ipHash ? samePurpose.filter((r) => r.ipHash === ipHash) : [];
  const throttled =
    recent.length >= OTP_MAX_PER_TARGET_PER_HOUR ||
    samePurpose.length >= OTP_MAX_PER_PURPOSE_PER_HOUR ||
    (lastSame && now - lastSame.createdAt.getTime() < OTP_GLOBAL_COOLDOWN_MS) ||
    (sameIp.length >= OTP_MAX_PER_IP_PER_HOUR) ||
    (sameIp[0] && now - sameIp[0].createdAt.getTime() < OTP_IP_COOLDOWN_MS);
  if (throttled) return null;

  const code = String(crypto.randomInt(100000, 1000000));
  const otpHash = sha256Hex(`${purpose}:${target}:${code}`, getOtpSecret());

  // Invalidate prior active OTPs for same target & purpose
  await db
    .update(otpVerifications)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpVerifications.target, target), eq(otpVerifications.purpose, purpose), isNull(otpVerifications.consumedAt)));

  const [row] = await db
    .insert(otpVerifications)
    .values({ target, purpose, otpHash, expiresAt, ipHash })
    .returning({ id: otpVerifications.id });
  return { id: row!.id, code, expiresAt };
}

/** Hands an issued OTP to the SMS provider (or console in non-production). Revokes the code if it could not be delivered. */
export async function deliverOtp(
  issued: IssuedOtp,
  target: string,
  purpose: OtpPurpose,
  options?: { allowPreview?: boolean; skipRevokeOnFail?: boolean }
): Promise<{ delivered: boolean; previewCode?: string }> {
  const db = getDb();
  const { code } = issued;
  const provider = process.env.OTP_PROVIDER ?? "console";
  let delivered = false;
  if (provider === "msg91") {
    if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch("https://control.msg91.com/api/v5/otp", {
          method: "POST",
          headers: { "Content-Type": "application/json", authkey: process.env.MSG91_AUTH_KEY },
          body: JSON.stringify({
            template_id: process.env.MSG91_TEMPLATE_ID,
            mobile: `91${normalizeIndianMobile(target)}`,
            otp: code,
          }),
          signal: controller.signal,
        });
        const payload = (await res.json().catch(() => null)) as { type?: string } | null;
        delivered = res.ok && (payload?.type ? payload.type === "success" : true);
        if (!delivered) console.error("[JustShadi OTP] MSG91 rejected the request", { status: res.status, type: payload?.type });
      } catch (err) {
        console.error("[JustShadi OTP] MSG91 request failed", err instanceof Error ? err.name : "unknown");
      } finally {
        clearTimeout(timer);
      }
    } else {
      console.error("[JustShadi OTP] OTP_PROVIDER=msg91 but MSG91_AUTH_KEY / MSG91_TEMPLATE_ID are missing");
    }
  } else if (process.env.NODE_ENV !== "production" || (isStagingDemoEnabled() && Boolean(siteHostname()))) {
    // Console provider is restricted to dev or explicit non-production staging preview hosts.
    console.info(`[JustShadi OTP][${purpose}] target=****${target.slice(-4)} code=${code}`);
    delivered = true;
  } else {
    console.error("[JustShadi OTP] OTP_PROVIDER is not 'msg91' in production; no SMS was sent");
  }

  if (!delivered && !options?.skipRevokeOnFail) {
    // Do not leave a live code behind that the user can never receive.
    await db.update(otpVerifications).set({ consumedAt: new Date() }).where(eq(otpVerifications.id, issued.id));
  }

  const canShowPreview = delivered && options?.allowPreview !== false && provider === "console" && isStagingDemoEnabled();
  return { delivered, previewCode: canShowPreview ? code : undefined };
}

/** True when delivery is a slow network call (so callers may run it after responding, keeping response time uniform). */
export function otpDeliveryIsRemote(): boolean {
  return (process.env.OTP_PROVIDER ?? "console") === "msg91";
}

export async function createOtpChallenge(
  target: string,
  purpose: OtpPurpose,
  options?: { allowPreview?: boolean; ip?: string }
): Promise<OtpChallengeResult> {
  const issued = await issueOtp(target, purpose, options?.ip);
  if (!issued) return { expiresAt: new Date(Date.now() + 10 * 60 * 1000), delivered: false, throttled: true };
  const out = await deliverOtp(issued, target, purpose, options);
  return { expiresAt: issued.expiresAt, previewCode: out.previewCode, delivered: out.delivered, throttled: false };
}

/**
 * Verifies an OTP atomically. The row is locked (SELECT … FOR UPDATE) inside a transaction so parallel
 * requests cannot exceed the 5-attempt budget or consume the same code twice.
 */
export async function verifyOtpChallenge(target: string, purpose: OtpPurpose, code: string): Promise<boolean> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const rows = await tx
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
      .limit(1)
      .for("update");

    const row = rows[0];
    if (!row || row.attempts >= 5) return false;

    const expected = sha256Hex(`${purpose}:${target}:${code}`, getOtpSecret());
    if (!timingSafeHexEqual(expected, row.otpHash)) {
      await tx
        .update(otpVerifications)
        .set({ attempts: sql`${otpVerifications.attempts} + 1` })
        .where(eq(otpVerifications.id, row.id));
      return false;
    }

    const consumed = await tx
      .update(otpVerifications)
      .set({ consumedAt: new Date() })
      .where(and(eq(otpVerifications.id, row.id), isNull(otpVerifications.consumedAt)))
      .returning({ id: otpVerifications.id });
    return consumed.length === 1;
  });
}

/** Records that the owner proved control of the mobile number (idempotent). */
export async function markPhoneVerified(userId: string) {
  const db = getDb();
  await db
    .update(users)
    .set({ phoneVerifiedAt: sql`COALESCE(${users.phoneVerifiedAt}, now())`, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export interface SessionContext {
  sessionId: string;
  user: typeof users.$inferSelect;
  effectiveUserId: string;
  actingAsDelegate: {
    relationship: string;
    permissions: { canShortlist: boolean; canChat: boolean; canRespondInterest: boolean; canEditProfile?: boolean };
    primaryName: string;
  } | null;
  profile: typeof profiles.$inferSelect | null;
  preferences: typeof partnerPreferences.$inferSelect | null;
  activePlanCode: string;
  phoneVerified: boolean;
}

/** Server components ask once per page render, however many of them need to know who is signed in. */
const getRenderSessionContext = cache(() => loadSessionContext());

export function getSessionContext(req?: Request): Promise<SessionContext | null> {
  return req ? loadSessionContext(req) : getRenderSessionContext();
}

async function loadSessionContext(req?: Request): Promise<SessionContext | null> {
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
  // A malformed value (stale cookie, tampered header) must be ignored, not passed to a UUID column where Postgres would
  // throw and break every request of this session.
  const actingAsRaw = actingAsHeader ?? jar.get(ACTING_AS_COOKIE_NAME)?.value ?? null;
  const actingAsCandidate = actingAsRaw && ACTING_AS_UUID_RE.test(actingAsRaw.trim()) ? actingAsRaw.trim().toLowerCase() : null;

  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  // One round trip for the signed-in member's own data. This runs on every page and API call, so each extra
  // query here is felt as a pause everywhere in the portal.
  const found = await db
    .select({
      session: sessions,
      user: users,
      profile: profiles,
      preferences: partnerPreferences,
      planCode: sql<string | null>`(
        select ${subscriptions.planCode} from ${subscriptions}
        where ${subscriptions.userId} = ${users.id} and ${subscriptions.status} = 'ACTIVE' and ${subscriptions.endsAt} > now()
        order by ${subscriptions.endsAt} desc limit 1
      )`,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .leftJoin(partnerPreferences, eq(partnerPreferences.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
    .limit(1);

  const row = found[0];
  if (!row || row.user.accountStatus === "SUSPENDED" || row.user.accountStatus === "DELETION_PENDING") {
    return null;
  }

  let effectiveUserId = row.user.id;
  let actingAsDelegate: SessionContext["actingAsDelegate"] = null;
  let profile = row.profile;
  let preferences = row.preferences;
  let planCode = row.planCode;

  if (actingAsCandidate && actingAsCandidate !== row.user.id) {
    const delRows = await db
      .select()
      .from(familyDelegates)
      .where(and(eq(familyDelegates.delegateUserId, row.user.id), eq(familyDelegates.primaryUserId, actingAsCandidate)))
      .limit(1);
    const del = delRows[0];
    if (del) {
      // Independent lookups for the member being managed: run them together.
      const [[primaryUser], [primaryProf], [primaryPrefs], [primarySub]] = await Promise.all([
        db.select().from(users).where(eq(users.id, del.primaryUserId)).limit(1),
        db.select().from(profiles).where(eq(profiles.userId, del.primaryUserId)).limit(1),
        db.select().from(partnerPreferences).where(eq(partnerPreferences.userId, del.primaryUserId)).limit(1),
        db
          .select()
          .from(subscriptions)
          .where(and(eq(subscriptions.userId, del.primaryUserId), eq(subscriptions.status, "ACTIVE"), gt(subscriptions.endsAt, new Date())))
          .orderBy(desc(subscriptions.endsAt))
          .limit(1),
      ]);
      if (primaryUser && primaryUser.accountStatus !== "SUSPENDED" && primaryUser.accountStatus !== "DELETION_PENDING") {
        effectiveUserId = del.primaryUserId;
        profile = primaryProf ?? null;
        preferences = primaryPrefs ?? null;
        planCode = primarySub?.planCode ?? null;
        actingAsDelegate = {
          relationship: del.relationship,
          permissions: del.permissions,
          primaryName: publicName(primaryProf?.firstName, primaryProf?.lastName, "Family Member"),
        };
      }
    }
  }

  return {
    sessionId: row.session.id,
    user: row.user,
    effectiveUserId,
    actingAsDelegate,
    profile: profile ?? null,
    preferences: preferences ?? null,
    activePlanCode: planCode ?? "FREE",
    phoneVerified: Boolean(row.user.phoneVerifiedAt),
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
    await db.insert(auditLogs).values({ actorUserId, action, targetTable, targetId, metadata });
  } catch (err) {
    // Never break the user flow, but never fail silently either: ops must be able to see lost audit rows.
    console.error("[JustShadi audit] write failed", { action, targetTable, targetId, error: err instanceof Error ? err.message : "unknown" });
  }
}

/** Throws when the audit row cannot be written. Use where the audit row IS the source of truth (e.g. quotas). */
export async function writeAuditLogStrict(
  actorUserId: string | null,
  action: string,
  targetTable: string,
  targetId: string | null = null,
  metadata: Record<string, unknown> = {}
) {
  const db = getDb();
  await db.insert(auditLogs).values({ actorUserId, action, targetTable, targetId, metadata });
}

export function isSuperAdmin(role: string): boolean {
  return role === "SUPER_ADMIN";
}

export function isBillingOrRmRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "RM";
}

export function isStaffRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "RM" || role === "MODERATOR";
}

const ROLE_RANK: Record<string, number> = { SUPER_ADMIN: 4, RM: 3, MODERATOR: 2, PARENT_DELEGATE: 1, MEMBER: 1 };

/** Staff may only act on accounts of strictly lower rank (a MODERATOR can never suspend an RM or SUPER_ADMIN). */
export function canActOnRole(actorRole: string, targetRole: string): boolean {
  return (ROLE_RANK[actorRole] ?? 0) > (ROLE_RANK[targetRole] ?? 0);
}
