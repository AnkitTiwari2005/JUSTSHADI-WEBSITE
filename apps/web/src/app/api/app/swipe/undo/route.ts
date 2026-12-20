import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { swipes } from "@justshadi/db";
import { checkRateLimit, getSessionContext } from "@/lib/auth";
import { forbidStaff, requirePhoneVerified } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canShortlist) {
    return NextResponse.json({ ok: false, error: "Delegate permission cannot undo swipes." }, { status: 403 });
  }

  const unverified = requirePhoneVerified(ctx);
  if (unverified) return unverified;
  if (!checkRateLimit(`swipe-undo:${ctx.effectiveUserId}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many undo actions. Please slow down." }, { status: 429 });
  }

  const db = getDb();
  const [lastSwipe] = await db
    .select()
    .from(swipes)
    .where(and(eq(swipes.actorId, ctx.effectiveUserId), eq(swipes.isUndone, false)))
    .orderBy(desc(swipes.createdAt))
    .limit(1);

  if (!lastSwipe) {
    return NextResponse.json({ ok: false, error: "Nothing left to undo." }, { status: 404 });
  }

  await db.update(swipes).set({ isUndone: true }).where(eq(swipes.id, lastSwipe.id));
  return NextResponse.json({ ok: true, targetId: lastSwipe.targetId });
}

export const POST = safeRoute(handlePOST);
