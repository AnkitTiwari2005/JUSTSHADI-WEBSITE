import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq, inArray, isNull, gt, count } from "drizzle-orm";
import { generateRandomHex, sessions, sha256Hex, users } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import {
  getSessionContext,
  isSuperAdmin,
  normalizeIndianMobile,
  readJsonBody,
  revokeAllUserSessions,
  writeAuditLogStrict,
} from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";

const NO_STORE = { "Cache-Control": "no-store" } as const;

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, staff: [] }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const [staffRows, activeSessions] = await Promise.all([
    db
      .select({
        id: users.id,
        memberCode: users.memberCode,
        email: users.email,
        phoneE164: users.phoneE164,
        staffRole: users.role,
        accountStatus: users.accountStatus,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(inArray(users.role, ["SUPER_ADMIN", "RM", "MODERATOR"]))
      .orderBy(desc(users.createdAt)),
    db
      .select({ userId: sessions.userId, n: count() })
      .from(sessions)
      .where(and(isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
      .groupBy(sessions.userId),
  ]);

  const sessMap = new Map(activeSessions.map((s) => [s.userId, Number(s.n ?? 0)]));
  return NextResponse.json({
    ok: true,
    staff: staffRows.map((s) => ({
      ...s,
      activeSessions: sessMap.get(s.id) ?? 0,
    })),
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    mobile?: string;
    email?: string;
    assignedRole?: string;
  }>(req, 8 * 1024);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });

  const parsedMob = IndianMobileSchema.safeParse(body.mobile ?? "");
  if (!parsedMob.success) {
    return NextResponse.json({ ok: false, error: "Enter a valid 10-digit Indian mobile number." }, { status: 422 });
  }
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Enter a valid staff email address." }, { status: 422 });
  }
  const assignedRole = body.assignedRole === "RM" ? "RM" : body.assignedRole === "MODERATOR" ? "MODERATOR" : null;
  if (!assignedRole) {
    return NextResponse.json({ ok: false, error: "Staff invite role must be RM or MODERATOR." }, { status: 422 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  if (!baseUrl) {
    return NextResponse.json({ ok: false, error: "NEXT_PUBLIC_SITE_URL is not configured." }, { status: 503 });
  }

  const mobile = normalizeIndianMobile(parsedMob.data);
  const db = getDb();
  const [dupMob] = await db.select({ id: users.id }).from(users).where(eq(users.phoneE164, mobile)).limit(1);
  if (dupMob) return NextResponse.json({ ok: false, error: "An account with this mobile already exists." }, { status: 409 });
  const [dupEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (dupEmail) return NextResponse.json({ ok: false, error: "An account with this email already exists." }, { status: 409 });

  const rawToken = generateRandomHex(24);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const memberCode = `JS-STF-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  const [created] = await db
    .insert(users)
    .values({
      memberCode,
      phoneE164: mobile,
      email,
      role: assignedRole,
      accountStatus: "ACTIVE",
      officeCreated: true,
      activationTokenHash: tokenHash,
      activationExpiresAt: expiresAt,
      phoneVerifiedAt: new Date(),
    })
    .returning({ id: users.id, memberCode: users.memberCode });

  await writeAuditLogStrict(ctx.user.id, "STUDIO_STAFF_INVITED", "users", created?.id ?? null, {
    assignedRole,
    email,
  });

  return NextResponse.json(
    { ok: true, memberCode: created?.memberCode, activationUrl: `${baseUrl}/activate/${rawToken}` },
    { headers: NO_STORE }
  );
}

async function handlePATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    staffUserId?: string;
    assignedRole?: "RM" | "MODERATOR";
    accountStatus?: "ACTIVE" | "SUSPENDED";
    revokeSessions?: boolean;
    reissueActivation?: boolean;
  }>(req, 8 * 1024);
  if (!body?.staffUserId || !isUuid(body.staffUserId)) {
    return NextResponse.json({ ok: false, error: "Valid staffUserId required." }, { status: 400 });
  }
  if (body.staffUserId === ctx.user.id) {
    return NextResponse.json({ ok: false, error: "Cannot change your own role or suspend yourself." }, { status: 403 });
  }

  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, body.staffUserId)).limit(1);
  if (!target || target.role === "SUPER_ADMIN" || !["RM", "MODERATOR"].includes(target.role)) {
    return NextResponse.json({ ok: false, error: "Only RM and MODERATOR staff accounts can be modified here." }, { status: 403 });
  }

  const nextStaffRole = body.assignedRole === "RM" || body.assignedRole === "MODERATOR" ? body.assignedRole : undefined;
  const nextStatus = body.accountStatus === "ACTIVE" || body.accountStatus === "SUSPENDED" ? body.accountStatus : undefined;

  if (!nextStaffRole && !nextStatus && !body.revokeSessions && !body.reissueActivation) {
    return NextResponse.json({ ok: false, error: "Choose a role, a status or an action to apply." }, { status: 422 });
  }

  // A fresh single-use link lets a staff member who lost their invite set (or reset) their own password.
  let activationUrl: string | undefined;
  if (body.reissueActivation) {
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
    if (!baseUrl) return NextResponse.json({ ok: false, error: "NEXT_PUBLIC_SITE_URL is not configured." }, { status: 503 });
    const rawToken = generateRandomHex(24);
    await db
      .update(users)
      .set({ activationTokenHash: sha256Hex(rawToken), activationExpiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), updatedAt: new Date() })
      .where(eq(users.id, target.id));
    activationUrl = `${baseUrl}/activate/${rawToken}`;
  }

  if (nextStaffRole || nextStatus) {
    await db
      .update(users)
      .set({
        ...(nextStaffRole ? { role: nextStaffRole } : {}),
        ...(nextStatus ? { accountStatus: nextStatus } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, target.id));
  }

  // A changed role must not keep working on the old session, and a suspended person must be signed out at once.
  if (body.revokeSessions || nextStatus === "SUSPENDED" || (nextStaffRole && nextStaffRole !== target.role)) {
    await revokeAllUserSessions(target.id);
  }

  await writeAuditLogStrict(ctx.user.id, "STUDIO_STAFF_UPDATED", "users", target.id, {
    assignedRole: nextStaffRole,
    accountStatus: nextStatus,
    revokedSessions: Boolean(body.revokeSessions || nextStatus === "SUSPENDED" || (nextStaffRole && nextStaffRole !== target.role)),
    reissuedActivation: Boolean(activationUrl),
  });

  return NextResponse.json({ ok: true, ...(activationUrl ? { activationUrl } : {}) }, { headers: NO_STORE });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const PATCH = safeRoute(handlePATCH);
