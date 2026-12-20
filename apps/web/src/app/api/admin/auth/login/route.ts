import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import {
  getDummyPasswordHash,
  hashPasswordAsync,
  passwordNeedsRehash,
  users,
  verifyPasswordAsync,
} from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import { checkRateLimit, getClientIp, readJsonBody } from "@/lib/auth";
import { finalizeAdminSession, findStaffUserByParsed, parseStaffIdentifier } from "@/lib/admin-auth";
import { safeRoute } from "@/lib/api-safe";

const MAX_FAILED_ATTEMPTS = 8;
const LOCK_MINUTES = 15;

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
      return NextResponse.json({ ok: false, error: "Staff ID / Email / Mobile and password are required." }, { status: 422 });
    }

    const parsed = parseStaffIdentifier(rawId);
    const ip = getClientIp(req);
    const limitKey = parsed?.normalized ?? rawId.toLowerCase();
    if (!checkRateLimit(`adminlogin:ip:${ip}`, 25, 10 * 60 * 1000) || !checkRateLimit(`adminlogin:${ip}:${limitKey}`, 10, 10 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Too many sign-in attempts. Wait 10 minutes or use Admin OTP." }, { status: 429 });
    }

    const db = getDb();
    const u = parsed ? await findStaffUserByParsed(parsed) : null;

    if (u?.lockedUntil && u.lockedUntil.getTime() > Date.now()) {
      return NextResponse.json(
        { ok: false, error: "Too many failed attempts on this staff account. Wait a few minutes or sign in with Admin OTP." },
        { status: 429 }
      );
    }

    // Constant-time password hash check + matching DB write keep timing uniform across valid & unknown IDs.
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
        await db
          .update(users)
          .set({ failedLoginAttempts: 0 })
          .where(eq(users.id, "00000000-0000-0000-0000-000000000000"));
      }
      return NextResponse.json({ ok: false, error: "Invalid staff credentials." }, { status: 401 });
    }

    if (u.accountStatus === "SUSPENDED" || u.accountStatus === "DELETION_PENDING") {
      return NextResponse.json({ ok: false, error: "This staff account is deactivated or suspended." }, { status: 403 });
    }

    const upgrade = passwordNeedsRehash(u.passwordHash) ? { passwordHash: await hashPasswordAsync(password) } : {};
    await db
      .update(users)
      .set({ failedLoginAttempts: 0, lockedUntil: null, ...upgrade })
      .where(eq(users.id, u.id));

    return await finalizeAdminSession(req, u, "LOGIN_ADMIN_PASSWORD");
  } catch (err) {
    console.error("[admin/auth/login] failed", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ ok: false, error: "Admin sign-in failed. Please try again." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
