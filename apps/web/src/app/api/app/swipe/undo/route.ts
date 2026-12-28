import { NextResponse } from "next/server";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { interests, notifications, shortlists, swipes } from "@justshadi/db";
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
  const UNDO_WINDOW_MS = 30 * 60 * 1000;
  const outcome = await db.transaction(async (tx) => {
    const [lastSwipe] = await tx
      .select()
      .from(swipes)
      .where(and(eq(swipes.actorId, ctx.effectiveUserId), eq(swipes.isUndone, false), gte(swipes.createdAt, new Date(Date.now() - UNDO_WINDOW_MS))))
      .orderBy(desc(swipes.createdAt))
      .limit(1)
      .for("update");
    if (!lastSwipe) return { kind: "none" as const };

    if (lastSwipe.action === "RIGHT_LIKE") {
      // A like also shortlisted the profile and may have sent a real interest + notification. Undo must reverse all of it,
      // but only while the other person has not reacted yet.
      const [interest] = await tx
        .select()
        .from(interests)
        .where(and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, lastSwipe.targetId)))
        .limit(1);
      const sentBySwipe = interest && interest.createdAt.getTime() >= lastSwipe.createdAt.getTime() - 10_000;
      if (interest && sentBySwipe) {
        if (interest.status !== "PENDING") return { kind: "responded" as const };
        // Taking a sent interest back is an interests action: shortlisting permission alone does not cover it.
        if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canRespondInterest) return { kind: "not-allowed" as const };
        await tx.delete(interests).where(eq(interests.id, interest.id));
        // Give the send back: remove only the ledger entry this swipe made.
        await tx.execute(sql`DELETE FROM interest_sends WHERE id = (
          SELECT id FROM interest_sends WHERE sender_id = ${ctx.effectiveUserId} AND receiver_id = ${lastSwipe.targetId}
          ORDER BY sent_at DESC LIMIT 1)`);
        // Delete exactly the notification created for THIS interest (its id is in the link), never another member's.
        await tx
          .delete(notifications)
          .where(and(eq(notifications.userId, lastSwipe.targetId), eq(notifications.kind, "INTEREST_RECEIVED"), eq(notifications.href, `/app/interests?i=${interest.id}`)));
      }
      // Only remove the shortlist entry if THIS swipe created it; a profile the member shortlisted by hand earlier stays.
      await tx
        .delete(shortlists)
        .where(and(eq(shortlists.userId, ctx.effectiveUserId), eq(shortlists.targetId, lastSwipe.targetId), gte(shortlists.createdAt, new Date(lastSwipe.createdAt.getTime() - 10_000))));
    }

    await tx.update(swipes).set({ isUndone: true }).where(eq(swipes.id, lastSwipe.id));
    return { kind: "ok" as const, targetId: lastSwipe.targetId };
  });

  if (outcome.kind === "none") {
    return NextResponse.json({ ok: false, error: "Nothing left to undo." }, { status: 404 });
  }
  if (outcome.kind === "not-allowed") {
    return NextResponse.json({ ok: false, error: "That like sent an interest, which you do not have permission to withdraw." }, { status: 403 });
  }
  if (outcome.kind === "responded") {
    return NextResponse.json({ ok: false, error: "They have already responded to this interest, so it can no longer be undone." }, { status: 409 });
  }
  return NextResponse.json({ ok: true, targetId: outcome.targetId });
}

export const POST = safeRoute(handlePOST);
