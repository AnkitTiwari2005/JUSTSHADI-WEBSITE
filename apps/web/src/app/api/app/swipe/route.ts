import { NextResponse } from "next/server";
import { and, count, eq, gte, or } from "drizzle-orm";
import { interests, notifications, profiles, shortlists, swipes, userBlocks } from "@justshadi/db";
import { getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { getDirectoryProfiles, getMemberQuotaSummary } from "@/lib/profile-service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  const ctx = await getSessionContext(req);
  const items = await getDirectoryProfiles({
    viewerUserId: ctx?.effectiveUserId ?? null,
    excludeSwiped: Boolean(ctx),
  });
  return NextResponse.json({ ok: true, profiles: items });
}

export async function POST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to save swipes & send interests." }, { status: 401 });

  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canShortlist) {
    return NextResponse.json({ ok: false, error: "Your family delegate access does not permit swiping or shortlisting." }, { status: 403 });
  }

  const body = await readJsonBody<{
    targetId?: string;
    action?: "RIGHT_LIKE" | "LEFT_PASS";
    note?: string;
    sendInterest?: boolean;
  }>(req);
  if (
    !body?.targetId ||
    !UUID_RE.test(body.targetId) ||
    body.targetId === ctx.effectiveUserId ||
    (body.action !== "RIGHT_LIKE" && body.action !== "LEFT_PASS")
  ) {
    return NextResponse.json({ ok: false, error: "Invalid swipe payload." }, { status: 422 });
  }

  const db = getDb();
  const [targetProf] = await db.select().from(profiles).where(eq(profiles.userId, body.targetId)).limit(1);
  if (!targetProf) return NextResponse.json({ ok: false, error: "Target profile not found." }, { status: 404 });

  const [blocked] = await db
    .select({ id: userBlocks.id })
    .from(userBlocks)
    .where(
      or(
        and(eq(userBlocks.blockerId, ctx.effectiveUserId), eq(userBlocks.blockedId, body.targetId)),
        and(eq(userBlocks.blockerId, body.targetId), eq(userBlocks.blockedId, ctx.effectiveUserId))
      )
    )
    .limit(1);
  if (blocked) {
    return NextResponse.json({ ok: false, error: "Interaction is unavailable for a blocked profile." }, { status: 403 });
  }

  const safeNote = typeof body.note === "string" ? body.note.trim().slice(0, 240) || null : null;

  await db
    .insert(swipes)
    .values({
      actorId: ctx.effectiveUserId,
      targetId: body.targetId,
      action: body.action,
      note: safeNote,
      isUndone: false,
    })
    .onConflictDoUpdate({
      target: [swipes.actorId, swipes.targetId],
      set: {
        action: body.action,
        note: safeNote,
        isUndone: false,
        createdAt: new Date(),
      },
    });

  let interestSent = false;
  let quotaBlocked = false;
  const delegateCanSendInterest = !ctx.actingAsDelegate || ctx.actingAsDelegate.permissions.canRespondInterest;
  if (body.action === "RIGHT_LIKE") {
    await db
      .insert(shortlists)
      .values({ userId: ctx.effectiveUserId, targetId: body.targetId })
      .onConflictDoNothing();

    if (body.sendInterest !== false && delegateCanSendInterest) {
      const quotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);
      const monthStart = new Date(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1);
      const [sentCount] = await db
        .select({ value: count() })
        .from(interests)
        .where(and(eq(interests.senderId, ctx.effectiveUserId), gte(interests.createdAt, monthStart)));

      if (!quotas.monthlyInterestLimit || Number(sentCount?.value ?? 0) < quotas.monthlyInterestLimit) {
        const [existingInt] = await db
          .select()
          .from(interests)
          .where(
            or(
              and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, body.targetId)),
              and(eq(interests.senderId, body.targetId), eq(interests.receiverId, ctx.effectiveUserId))
            )
          )
          .limit(1);

        if (!existingInt) {
          await db.insert(interests).values({
            senderId: ctx.effectiveUserId,
            receiverId: body.targetId,
            actingDelegateId: ctx.actingAsDelegate ? ctx.user.id : null,
            status: "PENDING",
            message: safeNote,
          });
          await db.insert(notifications).values({
            userId: body.targetId,
            kind: "INTEREST_RECEIVED",
            title: `${ctx.profile?.firstName ?? "A verified match"} sent you an interest`,
            body: safeNote?.slice(0, 140) || "Open Interests Hub to view profile and respond.",
            href: "/app/interests",
          });
          interestSent = true;
        }
      } else {
        quotaBlocked = true;
      }
    }
  }

  await writeAuditLog(ctx.user.id, `SWIPE_${body.action}`, "swipes", body.targetId);
  return NextResponse.json({ ok: true, action: body.action, interestSent, quotaBlocked });
}
