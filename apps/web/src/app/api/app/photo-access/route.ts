import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { notifications, photoAccessRequests, profiles, userBlocks } from "@justshadi/db";
import { getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, incoming: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const incoming = await db
    .select({
      id: photoAccessRequests.id,
      requesterId: photoAccessRequests.requesterId,
      status: photoAccessRequests.status,
      createdAt: photoAccessRequests.createdAt,
      firstName: profiles.firstName,
      lastName: profiles.lastName,
      citySlug: profiles.citySlug,
    })
    .from(photoAccessRequests)
    .innerJoin(profiles, eq(photoAccessRequests.requesterId, profiles.userId))
    .where(eq(photoAccessRequests.ownerId, ctx.effectiveUserId));

  return NextResponse.json({
    ok: true,
    incoming: incoming.map((r) => ({
      ...r,
      displayName: `${r.firstName} ${r.lastName[0] ?? ""}.`,
    })),
  });
}

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to request private photo access." }, { status: 401 });

  const body = await readJsonBody<{ ownerId?: string }>(req);
  if (!body?.ownerId || !UUID_RE.test(body.ownerId) || body.ownerId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Invalid target member." }, { status: 422 });
  }

  const db = getDb();
  const [targetProf] = await db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.userId, body.ownerId)).limit(1);
  if (!targetProf) return NextResponse.json({ ok: false, error: "Member not found." }, { status: 404 });

  const [blocked] = await db
    .select({ id: userBlocks.id })
    .from(userBlocks)
    .where(
      or(
        and(eq(userBlocks.blockerId, ctx.effectiveUserId), eq(userBlocks.blockedId, body.ownerId)),
        and(eq(userBlocks.blockerId, body.ownerId), eq(userBlocks.blockedId, ctx.effectiveUserId))
      )
    )
    .limit(1);
  if (blocked) {
    return NextResponse.json({ ok: false, error: "Photo request unavailable for this member." }, { status: 403 });
  }

  await db
    .insert(photoAccessRequests)
    .values({ requesterId: ctx.effectiveUserId, ownerId: body.ownerId, status: "PENDING" })
    .onConflictDoNothing();

  await db.insert(notifications).values({
    userId: body.ownerId,
    kind: "PHOTO_REQUEST",
    title: `${ctx.profile?.firstName ?? "A member"} requested private photo access`,
    body: "Approve or decline photo visibility inside Privacy & Settings.",
    href: "/app/settings",
  });

  return NextResponse.json({ ok: true, status: "PENDING" });
}

export async function PATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (ctx.actingAsDelegate) {
    return NextResponse.json({ ok: false, error: "Only the primary member can approve or decline private photos." }, { status: 403 });
  }

  const body = await readJsonBody<{ requestId?: string; status?: "APPROVED" | "DECLINED" }>(req);
  if (!body?.requestId || !UUID_RE.test(body.requestId) || (body.status !== "APPROVED" && body.status !== "DECLINED")) {
    return NextResponse.json({ ok: false, error: "Invalid status." }, { status: 422 });
  }

  const db = getDb();
  await db
    .update(photoAccessRequests)
    .set({ status: body.status })
    .where(and(eq(photoAccessRequests.id, body.requestId), eq(photoAccessRequests.ownerId, ctx.effectiveUserId)));

  return NextResponse.json({ ok: true, status: body.status });
}
