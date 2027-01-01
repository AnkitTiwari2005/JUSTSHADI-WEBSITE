import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { notifications, photoAccessRequests, profiles, userBlocks, users } from "@justshadi/db";
import { checkRateLimit, getSessionContext, readJsonBody } from "@/lib/auth";
import { forbidDelegate, forbidStaff, requirePhoneVerified, discoverableOnly } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";
import { publicName } from "@justshadi/shared";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, incoming: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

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
      displayName: publicName(r.firstName, r.lastName),
    })),
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to request private photo access." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const denied = forbidDelegate(ctx, "Only the primary member can request private photo access.") ?? requirePhoneVerified(ctx);
  if (denied) return denied;
  if (!checkRateLimit(`photoreq:${ctx.effectiveUserId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many photo requests. Please try again later." }, { status: 429 });
  }

  const body = await readJsonBody<{ ownerId?: string }>(req, 4 * 1024);
  if (!body?.ownerId || !UUID_RE.test(body.ownerId) || body.ownerId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Invalid target member." }, { status: 422 });
  }

  const db = getDb();
  const [targetProf] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(profiles.userId, body.ownerId), eq(profiles.isPaused, false), eq(users.accountStatus, "ACTIVE"), eq(users.role, "MEMBER"), discoverableOnly()))
    .limit(1);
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

  const inserted = await db
    .insert(photoAccessRequests)
    .values({ requesterId: ctx.effectiveUserId, ownerId: body.ownerId, status: "PENDING" })
    .onConflictDoNothing()
    .returning({ id: photoAccessRequests.id });

  // Notify only for a genuinely new request: repeated taps (or a re-request after a decline) must not spam the owner.
  if (inserted.length === 0) {
    const [current] = await db
      .select({ status: photoAccessRequests.status })
      .from(photoAccessRequests)
      .where(and(eq(photoAccessRequests.requesterId, ctx.effectiveUserId), eq(photoAccessRequests.ownerId, body.ownerId)))
      .limit(1);
    return NextResponse.json({ ok: true, status: current?.status ?? "PENDING" });
  }

  await db.insert(notifications).values({
    userId: body.ownerId,
    actorId: ctx.effectiveUserId,
    kind: "PHOTO_REQUEST",
    title: `${publicName(ctx.profile?.firstName, ctx.profile?.lastName, "A member")} requested private photo access`,
    body: "Approve or decline photo visibility inside Privacy & Settings.",
    href: "/app/settings",
  });

  return NextResponse.json({ ok: true, status: "PENDING" });
}

async function handlePATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  if (ctx.actingAsDelegate) {
    return NextResponse.json({ ok: false, error: "Only the primary member can approve or decline private photos." }, { status: 403 });
  }

  const body = await readJsonBody<{ requestId?: string; status?: "APPROVED" | "DECLINED" }>(req);
  if (!body?.requestId || !UUID_RE.test(body.requestId) || (body.status !== "APPROVED" && body.status !== "DECLINED")) {
    return NextResponse.json({ ok: false, error: "Invalid status." }, { status: 422 });
  }

  const db = getDb();
  if (body.status === "APPROVED") {
    // Never grant private-photo access to an account that has since been suspended, paused for deletion or removed.
    const [req0] = await db
      .select({ requesterStatus: users.accountStatus })
      .from(photoAccessRequests)
      .innerJoin(users, eq(users.id, photoAccessRequests.requesterId))
      .where(and(eq(photoAccessRequests.id, body.requestId), eq(photoAccessRequests.ownerId, ctx.effectiveUserId)))
      .limit(1);
    if (req0 && req0.requesterStatus !== "ACTIVE") {
      return NextResponse.json({ ok: false, error: "This member is no longer active, so access cannot be granted." }, { status: 409 });
    }
  }
  const updated = await db
    .update(photoAccessRequests)
    .set({ status: body.status })
    .where(and(eq(photoAccessRequests.id, body.requestId), eq(photoAccessRequests.ownerId, ctx.effectiveUserId)))
    .returning({ requesterId: photoAccessRequests.requesterId });
  if (updated.length === 0) return NextResponse.json({ ok: false, error: "Request not found." }, { status: 404 });

  if (body.status === "APPROVED" && updated[0]) {
    await db.insert(notifications).values({
      userId: updated[0].requesterId,
      actorId: ctx.effectiveUserId,
      kind: "PHOTO_REQUEST_APPROVED",
      title: `${publicName(ctx.profile?.firstName, ctx.profile?.lastName, "A member")} approved your private photo request`,
      body: "You can now view their photos from their profile.",
      href: `/app/profile/${ctx.effectiveUserId}`,
    });
  }
  return NextResponse.json({ ok: true, status: body.status });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const PATCH = safeRoute(handlePATCH);
