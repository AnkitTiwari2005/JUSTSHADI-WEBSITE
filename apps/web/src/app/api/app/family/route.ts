import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { familyDelegates, profiles, users } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import {
  ACTING_AS_COOKIE_NAME,
  checkRateLimit,
  getSessionContext,
  normalizeIndianMobile,
  readJsonBody,
  writeAuditLog,
} from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { forbidDelegate, forbidStaff, requirePhoneVerified } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";
import { publicName } from "@justshadi/shared";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, delegates: [], managingProfiles: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const db = getDb();
  const delegatesQuery = db
    .select({
      id: familyDelegates.id,
      delegateUserId: familyDelegates.delegateUserId,
      relationship: familyDelegates.relationship,
      permissions: familyDelegates.permissions,
      mobile: users.phoneE164,
    })
    .from(familyDelegates)
    .innerJoin(users, eq(familyDelegates.delegateUserId, users.id))
    .where(eq(familyDelegates.primaryUserId, ctx.user.id));

  const managingQuery = db
    .select({
      primaryUserId: familyDelegates.primaryUserId,
      relationship: familyDelegates.relationship,
      permissions: familyDelegates.permissions,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
    })
    .from(familyDelegates)
    .innerJoin(profiles, eq(familyDelegates.primaryUserId, profiles.userId))
    .where(eq(familyDelegates.delegateUserId, ctx.user.id));

  const [delegates, managing] = await Promise.all([delegatesQuery, managingQuery]);

  return NextResponse.json({
    ok: true,
    actingAsPrimaryId: ctx.actingAsDelegate ? ctx.effectiveUserId : null,
    delegates: delegates.map((d) => ({
      ...d,
      maskedMobile: `${d.mobile.slice(0, 2)}XXXXXX${d.mobile.slice(-2)}`,
    })),
    managingProfiles: managing.map((m) => ({
      primaryUserId: m.primaryUserId,
      relationship: m.relationship,
      permissions: m.permissions,
      displayName: publicName(m.firstName, m.lastName),
    })),
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const body = await readJsonBody<{
    action?: "invite" | "switch_profile";
    primaryUserId?: string | null;
    mobile?: string;
    relationship?: string;
    permissions?: { canShortlist?: boolean; canChat?: boolean; canRespondInterest?: boolean; canEditProfile?: boolean };
  }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });

  const db = getDb();

  if (body.action === "switch_profile") {
    const jar = await cookies();
    if (!body.primaryUserId) {
      jar.delete(ACTING_AS_COOKIE_NAME);
      return NextResponse.json({ ok: true, actingAsPrimaryId: null });
    }
    if (!UUID_RE.test(body.primaryUserId)) {
      return NextResponse.json({ ok: false, error: "Invalid primary profile ID." }, { status: 422 });
    }
    const [validLink] = await db
      .select()
      .from(familyDelegates)
      .where(and(eq(familyDelegates.delegateUserId, ctx.user.id), eq(familyDelegates.primaryUserId, body.primaryUserId)))
      .limit(1);
    if (!validLink) {
      return NextResponse.json({ ok: false, error: "You are not authorized as a delegate for this profile." }, { status: 403 });
    }
    const [primary] = await db.select({ status: users.accountStatus }).from(users).where(eq(users.id, body.primaryUserId)).limit(1);
    if (primary?.status !== "ACTIVE") {
      return NextResponse.json({ ok: false, error: "This profile is not currently active." }, { status: 403 });
    }
    jar.set(ACTING_AS_COOKIE_NAME, body.primaryUserId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
    return NextResponse.json({ ok: true, actingAsPrimaryId: body.primaryUserId });
  }

  if (ctx.actingAsDelegate) {
    return NextResponse.json({ ok: false, error: "Only the primary member can invite family delegates." }, { status: 403 });
  }

  // Handing someone control of your account is the most sensitive thing on this page: verified phone, rate-limited, capped.
  const unverified = requirePhoneVerified(ctx);
  if (unverified) return unverified;
  if (!checkRateLimit(`family-invite:${ctx.user.id}`, 10, 24 * 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many invitations today. Please try again tomorrow." }, { status: 429 });
  }
  const [existingCount] = await db.select({ n: count() }).from(familyDelegates).where(eq(familyDelegates.primaryUserId, ctx.user.id));
  if (Number(existingCount?.n ?? 0) >= 5) {
    return NextResponse.json({ ok: false, error: "You can link up to 5 family delegates. Remove one first." }, { status: 422 });
  }

  const parsedMob = IndianMobileSchema.safeParse(body.mobile ?? "");
  if (!parsedMob.success) {
    return NextResponse.json({ ok: false, error: "Enter a valid 10-digit Indian mobile number for your parent/guardian." }, { status: 422 });
  }
  const mobile = normalizeIndianMobile(parsedMob.data);
  if (mobile === ctx.user.phoneE164) {
    return NextResponse.json({ ok: false, error: "Use a separate parent or family mobile number—not your own." }, { status: 422 });
  }

  let [delegateUser] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
  if (!delegateUser) {
    const [created] = await db
      .insert(users)
      .values({
        memberCode: `JS-FAM-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        phoneE164: mobile,
        passwordHash: null,
        role: "PARENT_DELEGATE",
        accountStatus: "ACTIVE",
        officeCreated: false,
      })
      .returning();
    delegateUser = created;
  }

  if (!delegateUser) return NextResponse.json({ ok: false, error: "Could not add family delegate." }, { status: 500 });
  // Staff accounts can never be family delegates, and a suspended / deleting account cannot be linked.
  if (delegateUser.role === "SUPER_ADMIN" || delegateUser.role === "RM" || delegateUser.role === "MODERATOR") {
    return NextResponse.json({ ok: false, error: "This mobile number cannot be used as a family delegate." }, { status: 422 });
  }
  if (delegateUser.accountStatus !== "ACTIVE") {
    return NextResponse.json({ ok: false, error: "This mobile number cannot be linked right now." }, { status: 422 });
  }

  const perms = {
    canShortlist: Boolean(body.permissions?.canShortlist ?? true),
    canChat: Boolean(body.permissions?.canChat ?? false),
    canRespondInterest: Boolean(body.permissions?.canRespondInterest ?? false),
    canEditProfile: body.permissions?.canEditProfile === true,
  };

  await db
    .insert(familyDelegates)
    .values({
      primaryUserId: ctx.user.id,
      delegateUserId: delegateUser.id,
      relationship: (typeof body.relationship === "string" ? body.relationship : "Parent").trim().slice(0, 32) || "Parent",
      permissions: perms,
    })
    .onConflictDoUpdate({
      target: [familyDelegates.primaryUserId, familyDelegates.delegateUserId],
      set: {
        relationship: (typeof body.relationship === "string" ? body.relationship : "Parent").trim().slice(0, 32) || "Parent",
        permissions: perms,
      },
    });

  await writeAuditLog(ctx.user.id, "FAMILY_DELEGATE_LINKED", "family_delegates", delegateUser.id);
  return NextResponse.json({
    ok: true,
    message: "Family delegate linked! Parent can sign in anytime using Mobile OTP on their own number.",
  });
}

async function handleDELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  if (ctx.actingAsDelegate) {
    return NextResponse.json({ ok: false, error: "Only the primary member can revoke family delegates." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const delegateId = searchParams.get("id");
  if (!delegateId || !UUID_RE.test(delegateId)) {
    return NextResponse.json({ ok: false, error: "Invalid delegate record id." }, { status: 400 });
  }

  const db = getDb();
  await db
    .delete(familyDelegates)
    .where(and(eq(familyDelegates.id, delegateId), eq(familyDelegates.primaryUserId, ctx.user.id)));

  await writeAuditLog(ctx.user.id, "FAMILY_DELEGATE_REVOKED", "family_delegates", delegateId);
  return NextResponse.json({ ok: true });
}

async function handlePATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  const denied = forbidDelegate(ctx, "Only the primary member can change delegate permissions.");
  if (denied) return denied;

  const body = await readJsonBody<{
    delegateRecordId?: string;
    relationship?: string;
    permissions?: { canShortlist?: boolean; canChat?: boolean; canRespondInterest?: boolean; canEditProfile?: boolean };
  }>(req, 4 * 1024);
  if (!body?.delegateRecordId || !UUID_RE.test(body.delegateRecordId)) {
    return NextResponse.json({ ok: false, error: "Invalid delegate record id." }, { status: 400 });
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(familyDelegates)
    .where(and(eq(familyDelegates.id, body.delegateRecordId), eq(familyDelegates.primaryUserId, ctx.user.id)))
    .limit(1);
  if (!existing) return NextResponse.json({ ok: false, error: "Family delegate record not found." }, { status: 404 });

  const nextRel =
    typeof body.relationship === "string" && body.relationship.trim()
      ? body.relationship.trim().slice(0, 32)
      : existing.relationship;
  const nextPerms = body.permissions
    ? {
        canShortlist: Boolean(body.permissions.canShortlist),
        canChat: Boolean(body.permissions.canChat),
        canRespondInterest: Boolean(body.permissions.canRespondInterest),
        canEditProfile: body.permissions.canEditProfile === true,
      }
    : existing.permissions;

  const [updated] = await db
    .update(familyDelegates)
    .set({ relationship: nextRel, permissions: nextPerms })
    .where(and(eq(familyDelegates.id, existing.id), eq(familyDelegates.primaryUserId, ctx.user.id)))
    .returning();

  await writeAuditLog(ctx.user.id, "FAMILY_DELEGATE_UPDATED", "family_delegates", existing.delegateUserId, {
    relationship: nextRel,
    permissions: nextPerms,
  });
  return NextResponse.json({ ok: true, delegate: updated });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const PATCH = safeRoute(handlePATCH);
export const DELETE = safeRoute(handleDELETE);
