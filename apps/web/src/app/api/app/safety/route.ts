import { NextResponse } from "next/server";
import { safetyReports, userBlocks } from "@justshadi/db";
import { getSessionContext, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to block or report a profile." }, { status: 401 });

  const body = (await req.json()) as {
    action?: "block" | "report" | "block_and_report";
    targetId?: string;
    reason?: string;
    details?: string;
  };
  if (!body.targetId || body.targetId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Invalid profile reference." }, { status: 422 });
  }

  const db = getDb();
  const mode = body.action ?? "block_and_report";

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
      reason: (body.reason ?? "Inappropriate behaviour / mismatch details").slice(0, 80),
      details: body.details?.trim().slice(0, 1000) ?? null,
      status: "OPEN",
    });
  }

  await writeAuditLog(ctx.user.id, `SAFETY_${mode.toUpperCase()}`, "safety_reports", body.targetId, {
    reason: body.reason,
  });

  return NextResponse.json({
    ok: true,
    message: "Action completed. This profile has been hidden from your feeds and escalated to our Rohini safety desk.",
  });
}
