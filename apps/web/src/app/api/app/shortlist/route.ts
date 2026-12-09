import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { shortlists } from "@justshadi/db";
import { getSessionContext } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

export async function POST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to shortlist profiles." }, { status: 401 });

  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canShortlist) {
    return NextResponse.json({ ok: false, error: "Delegate does not have shortlist permission." }, { status: 403 });
  }

  const body = (await req.json()) as { targetId?: string };
  if (!body.targetId) return NextResponse.json({ ok: false, error: "targetId required." }, { status: 400 });

  const db = getDb();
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
