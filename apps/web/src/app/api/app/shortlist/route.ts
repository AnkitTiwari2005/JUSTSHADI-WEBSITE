import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { profiles, shortlists, userBlocks, users } from "@justshadi/db";
import { checkRateLimit, getSessionContext, readJsonBody } from "@/lib/auth";
import { discoverableOnly, forbidStaff } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handlePOST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to shortlist profiles." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canShortlist) {
    return NextResponse.json({ ok: false, error: "Delegate does not have shortlist permission." }, { status: 403 });
  }

  if (!checkRateLimit(`shortlist:${ctx.effectiveUserId}`, 200, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many shortlist actions. Please slow down." }, { status: 429 });
  }
  const body = await readJsonBody<{ targetId?: string }>(req, 2 * 1024);
  if (!body?.targetId || !UUID_RE.test(body.targetId) || body.targetId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Valid targetId required." }, { status: 400 });
  }

  const db = getDb();
  // Removing is always allowed, even when the profile has since been paused, suspended or blocked: otherwise a stale entry
  // could never be taken off the list. Only ADDING needs the eligibility checks below.
  const removed = await db
    .delete(shortlists)
    .where(and(eq(shortlists.userId, ctx.effectiveUserId), eq(shortlists.targetId, body.targetId)))
    .returning({ id: shortlists.id });
  if (removed.length > 0) return NextResponse.json({ ok: true, shortlisted: false });

  const [targetProf] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(profiles.userId, body.targetId), eq(profiles.isPaused, false), eq(users.accountStatus, "ACTIVE"), eq(users.role, "MEMBER"), discoverableOnly()))
    .limit(1);
  if (!targetProf) return NextResponse.json({ ok: false, error: "Target profile not found." }, { status: 404 });
  const [blocked] = await db
    .select({ id: userBlocks.id })
    .from(userBlocks)
    .where(
      or(
        and(eq(userBlocks.blockerId, ctx.effectiveUserId), eq(userBlocks.blockedId, body.targetId)),
        and(eq(userBlocks.blockerId, body.targetId), eq(userBlocks.blockedId, ctx.effectiveUserId))
      )
    )
    .limit(1);
  if (blocked) return NextResponse.json({ ok: false, error: "Target profile not found." }, { status: 404 });

  // (Atomic toggle: delete-if-present above, insert-if-absent below, so two racing taps cannot double-insert.)
  await db.insert(shortlists).values({ userId: ctx.effectiveUserId, targetId: body.targetId }).onConflictDoNothing();
  return NextResponse.json({ ok: true, shortlisted: true });
}

export const POST = safeRoute(handlePOST);
