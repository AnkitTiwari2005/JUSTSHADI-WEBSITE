import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { safetyReports, userBlocks, users } from "@justshadi/db";
import { getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to block or report a profile." }, { status: 401 });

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

  if (mode === "block" || mode === "block_and_report") {
    await db
      .insert(userBlocks)
      .values({ blockerId: ctx.effectiveUserId, blockedId: body.targetId })
      .onConflictDoNothing();
  }

  if (mode === "report" || mode === "block_and_report") {
    await db.insert(safetyReports).values({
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
