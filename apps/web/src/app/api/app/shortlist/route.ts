import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { profiles, shortlists } from "@justshadi/db";
import { getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to shortlist profiles." }, { status: 401 });

  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canShortlist) {
    return NextResponse.json({ ok: false, error: "Delegate does not have shortlist permission." }, { status: 403 });
  }

  const body = await readJsonBody<{ targetId?: string }>(req);
  if (!body?.targetId || !UUID_RE.test(body.targetId) || body.targetId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Valid targetId required." }, { status: 400 });
  }

  const db = getDb();
  const [targetProf] = await db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.userId, body.targetId)).limit(1);
  if (!targetProf) return NextResponse.json({ ok: false, error: "Target profile not found." }, { status: 404 });

  const [existing] = await db
    .select()
    .from(shortlists)
    .where(and(eq(shortlists.userId, ctx.effectiveUserId), eq(shortlists.targetId, body.targetId)))
    .limit(1);

  if (existing) {
    await db.delete(shortlists).where(eq(shortlists.id, existing.id));
    return NextResponse.json({ ok: true, shortlisted: false });
  }

  await db.insert(shortlists).values({ userId: ctx.effectiveUserId, targetId: body.targetId });
  return NextResponse.json({ ok: true, shortlisted: true });
}
