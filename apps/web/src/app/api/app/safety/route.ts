import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { notifications, safetyReports, userBlocks, users } from "@justshadi/db";
import { checkRateLimit, getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { forbidDelegate, forbidStaff } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to block or report a profile." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  if (!checkRateLimit(`safety:${ctx.effectiveUserId}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many safety actions. Please try again later." }, { status: 429 });
  }

  const body = await readJsonBody<{
    action?: "block" | "report" | "block_and_report";
    targetId?: string;
    reason?: string;
    details?: string;
  }>(req);
  if (!body?.targetId || !UUID_RE.test(body.targetId) || body.targetId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Invalid profile reference." }, { status: 422 });
  }

  const db = getDb();
  const [targetUser] = await db.select({ id: users.id }).from(users).where(eq(users.id, body.targetId)).limit(1);
  if (!targetUser) {
    return NextResponse.json({ ok: false, error: "Target account not found." }, { status: 404 });
  }

  const mode = body.action === "block" || body.action === "report" ? body.action : "block_and_report";
  // A family delegate may REPORT abuse, but blocking changes the owner's own account state, so that stays with the owner.
  if (mode !== "report") {
    const denied = forbidDelegate(ctx, "Only the primary member can block a profile. You can still file a report.");
    if (denied) return denied;
  }

  if (mode === "block" || mode === "block_and_report") {
    await db
      .insert(userBlocks)
      .values({ blockerId: ctx.effectiveUserId, blockedId: body.targetId })
      .onConflictDoNothing();
    // Neither side should keep seeing the other's name or message text in their notification inbox.
    await db
      .delete(notifications)
      .where(
        or(
          and(eq(notifications.userId, ctx.effectiveUserId), eq(notifications.actorId, body.targetId)),
          and(eq(notifications.userId, body.targetId), eq(notifications.actorId, ctx.effectiveUserId))
        )
      );
  }

  if (mode === "report" || mode === "block_and_report") {
    // One open report per reporter+target: repeated clicks must not flood the moderation queue.
    const [dup] = await db
      .select({ id: safetyReports.id })
      .from(safetyReports)
      .where(and(eq(safetyReports.reporterId, ctx.effectiveUserId), eq(safetyReports.reportedUserId, body.targetId), eq(safetyReports.status, "OPEN")))
      .limit(1);
    if (!dup) await db.insert(safetyReports).values({
      reporterId: ctx.effectiveUserId,
      reportedUserId: body.targetId,
      reason: (typeof body.reason === "string" ? body.reason : "Inappropriate behaviour / mismatch details").slice(0, 80),
      details: typeof body.details === "string" ? body.details.trim().slice(0, 1000) || null : null,
      status: "OPEN",
    });
  }

  await writeAuditLog(ctx.user.id, `SAFETY_${mode.toUpperCase()}`, "safety_reports", body.targetId, {
    reason: typeof body.reason === "string" ? body.reason.slice(0, 80) : undefined,
  });

  return NextResponse.json({
    ok: true,
    message: "Action completed. This profile has been hidden from your feeds and escalated to our Rohini safety desk.",
  });
}

export const POST = safeRoute(handlePOST);
