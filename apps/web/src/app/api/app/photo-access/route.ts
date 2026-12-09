import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { notifications, photoAccessRequests, profiles } from "@justshadi/db";
import { getSessionContext } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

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

  const body = (await req.json()) as { ownerId?: string };
  if (!body.ownerId || body.ownerId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Invalid target member." }, { status: 422 });
  }

  const db = getDb();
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

  const body = (await req.json()) as { requestId?: string; status?: "APPROVED" | "DECLINED" };
  if (!body.requestId || (body.status !== "APPROVED" && body.status !== "DECLINED")) {
    return NextResponse.json({ ok: false, error: "Invalid status." }, { status: 422 });
  }

  const db = getDb();
  await db
    .update(photoAccessRequests)
    .set({ status: body.status })
    .where(and(eq(photoAccessRequests.id, body.requestId), eq(photoAccessRequests.ownerId, ctx.effectiveUserId)));

  return NextResponse.json({ ok: true, status: body.status });
}
