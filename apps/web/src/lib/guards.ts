import { NextResponse } from "next/server";
import { isNotNull } from "drizzle-orm";
import { users } from "@justshadi/db";
import { isPhoneVerificationRequired, isStaffRole, type SessionContext } from "./auth";

type DelegatePermission = keyof NonNullable<SessionContext["actingAsDelegate"]>["permissions"];

export function jsonError(status: number, error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, error, ...extra }, { status });
}

/**
 * Blocks sensitive actions (sending interests, chatting, uploading, requesting photos…) until the signed-in
 * user has proven control of their mobile number via OTP. This closes the "register with someone else's
 * number and squat on it" hole. Disable with REQUIRE_PHONE_VERIFICATION=false.
 */
export function requirePhoneVerified(ctx: SessionContext): NextResponse | null {
  if (!isPhoneVerificationRequired()) return null;
  if (ctx.phoneVerified) return null;
  return jsonError(403, "Please verify your mobile number with the OTP we sent before using this feature.", {
    code: "PHONE_NOT_VERIFIED",
  });
}

/** A family delegate may act only if the primary member explicitly granted `permission`. */
export function requireDelegatePermission(ctx: SessionContext, permission: DelegatePermission): NextResponse | null {
  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions[permission]) {
    return jsonError(403, "The primary member has not granted you permission for this action.", { code: "DELEGATE_FORBIDDEN" });
  }
  return null;
}

/** Actions that must only ever be performed by the account owner (billing, privacy, pause, photos, uploads, export, deletion…). */
export function forbidDelegate(ctx: SessionContext, message = "Family delegates cannot perform this action."): NextResponse | null {
  if (ctx.actingAsDelegate) return jsonError(403, message, { code: "DELEGATE_FORBIDDEN" });
  return null;
}

/** Blocks staff operator accounts from member-only portal actions so staff & matchmaking states never mix. */
export function forbidStaff(
  ctx: SessionContext,
  message = "Staff accounts operate in Studio Desk, not the Member Portal."
): NextResponse | null {
  if (isStaffRole(ctx.user.role)) return jsonError(403, message, { code: "STAFF_MEMBER_PORTAL_FORBIDDEN" });
  return null;
}

/** Cheap, dependency-free UUID check so malformed ids become a 404 instead of a database exception. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/**
 * True for a Postgres unique violation (23505). Pass `constraint` to match a specific index/constraint name.
 * Works for both raw driver errors and errors wrapped with `.cause`.
 */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = err as { code?: string; constraint_name?: string; constraint?: string; cause?: unknown } | null;
  const inner = (e?.cause ?? null) as { code?: string; constraint_name?: string; constraint?: string } | null;
  for (const c of [e, inner]) {
    if (c?.code === "23505") {
      if (!constraint) return true;
      const name = c.constraint_name ?? c.constraint ?? "";
      if (name === constraint) return true;
    }
  }
  return false;
}

/**
 * SQL predicate: only members whose mobile number is verified may be discovered, viewed, shortlisted or contacted.
 * Keeps unverified (possibly fake or squatted) sign-ups out of other members' feeds. Honors REQUIRE_PHONE_VERIFICATION.
 * Returns undefined when enforcement is off, which `and(...)` ignores.
 */
export function discoverableOnly() {
  return isPhoneVerificationRequired() ? isNotNull(users.phoneVerifiedAt) : undefined;
}
