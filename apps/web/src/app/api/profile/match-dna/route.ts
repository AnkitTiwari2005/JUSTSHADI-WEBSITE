import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { profiles } from "@justshadi/db";
import { getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { forbidDelegate, forbidStaff } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to save Match DNA to your profile." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const denied = forbidDelegate(ctx, "Only the primary member can change Match DNA.");
  if (denied) return denied;

  const body = await readJsonBody<{ vector?: unknown[] }>(req, 2 * 1024);
  if (!body || !Array.isArray(body.vector) || body.vector.length !== 6) {
    return NextResponse.json({ ok: false, error: "Match DNA requires all 6 compatibility pillars." }, { status: 422 });
  }
  const clean = body.vector.map((n) => {
    const v = Number(n);
    return Number.isFinite(v) ? Math.max(1, Math.min(5, Math.round(v))) : 3;
  });
  const db = getDb();
  await db.update(profiles).set({ matchDnaVector: clean, updatedAt: new Date() }).where(eq(profiles.userId, ctx.effectiveUserId));
  await writeAuditLog(ctx.user.id, "MATCH_DNA_SAVED", "profiles", ctx.effectiveUserId);
  return NextResponse.json({ ok: true, matchDnaVector: clean });
}

export const POST = safeRoute(handlePOST);
