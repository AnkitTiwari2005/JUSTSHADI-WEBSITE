import { NextResponse } from "next/server";
import { and, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import "@justshadi/shared/schemas";
import { familyDelegates, familyReviews, profiles, userBlocks, users } from "@justshadi/db";
import { checkRateLimit, getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { discoverableOnly, forbidStaff, isUuid, requireDelegatePermission } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";

const UpsertReviewSchema = z.object({
  targetId: z.string().refine(isUuid, "Valid target profile is required."),
  vote: z.enum(["YES", "HOLD", "PASS"]).optional().default("HOLD"),
  tags: z.array(z.string().trim().min(1).max(32)).max(6).optional().default([]),
  note: z.string().trim().max(300).optional(),
});

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: true, reviews: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const { searchParams } = new URL(req.url);
  const targetId = searchParams.get("targetId");
  const db = getDb();

  const whereClause =
    targetId && isUuid(targetId)
      ? and(eq(familyReviews.primaryUserId, ctx.effectiveUserId), eq(familyReviews.targetUserId, targetId))
      : eq(familyReviews.primaryUserId, ctx.effectiveUserId);

  const [rows, delegateLinks] = await Promise.all([
    db.select().from(familyReviews).where(whereClause).orderBy(desc(familyReviews.updatedAt)).limit(120),
    db
      .select({
        delegateUserId: familyDelegates.delegateUserId,
        relationship: familyDelegates.relationship,
      })
      .from(familyDelegates)
      .where(eq(familyDelegates.primaryUserId, ctx.effectiveUserId)),
  ]);

  const relationMap = new Map(delegateLinks.map((d) => [d.delegateUserId, d.relationship]));

  return NextResponse.json(
    {
      ok: true,
      reviews: rows.map((r) => ({
        id: r.id,
        targetId: r.targetUserId,
        reviewerUserId: r.reviewerUserId,
        isMine: r.reviewerUserId === ctx.user.id,
        reviewerRole: r.reviewerUserId === ctx.effectiveUserId ? "Primary" : (relationMap.get(r.reviewerUserId) ?? "Family"),
        vote: r.vote,
        tags: r.tags,
        note: r.note,
        updatedAt: r.updatedAt.toISOString(),
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  const denied = requireDelegatePermission(ctx, "canShortlist");
  if (denied) return denied;

  if (!checkRateLimit(`famrev:${ctx.user.id}`, 120, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many family review updates." }, { status: 429 });
  }

  const rawBody = await readJsonBody<Record<string, unknown>>(req, 4 * 1024);
  const parsed = UpsertReviewSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid review payload." }, { status: 422 });
  }
  const { targetId, vote, tags, note } = parsed.data;
  if (targetId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Cannot review your own profile." }, { status: 422 });
  }

  const db = getDb();
  const [targetProf] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(profiles.userId, targetId), eq(profiles.isPaused, false), eq(users.accountStatus, "ACTIVE"), eq(users.role, "MEMBER"), discoverableOnly()))
    .limit(1);
  if (!targetProf) return NextResponse.json({ ok: false, error: "Profile not found." }, { status: 404 });

  const [blocked] = await db
    .select({ id: userBlocks.id })
    .from(userBlocks)
    .where(
      or(
        and(eq(userBlocks.blockerId, ctx.effectiveUserId), eq(userBlocks.blockedId, targetId)),
        and(eq(userBlocks.blockerId, targetId), eq(userBlocks.blockedId, ctx.effectiveUserId))
      )
    )
    .limit(1);
  if (blocked) return NextResponse.json({ ok: false, error: "Profile unavailable." }, { status: 403 });

  const cleanTags = [...new Set(tags.map((t) => t.trim()).filter(Boolean))].slice(0, 6);
  const cleanNote = note ? note.trim().slice(0, 300) || null : null;

  const [saved] = await db
    .insert(familyReviews)
    .values({
      primaryUserId: ctx.effectiveUserId,
      reviewerUserId: ctx.user.id,
      targetUserId: targetId,
      vote,
      tags: cleanTags,
      note: cleanNote,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [familyReviews.primaryUserId, familyReviews.reviewerUserId, familyReviews.targetUserId],
      set: {
        vote,
        tags: cleanTags,
        note: cleanNote,
        updatedAt: new Date(),
      },
    })
    .returning();

  await writeAuditLog(ctx.user.id, "FAMILY_REVIEW_SAVED", "family_reviews", targetId, { vote });
  return NextResponse.json({ ok: true, review: saved });
}

async function handleDELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  const denied = requireDelegatePermission(ctx, "canShortlist");
  if (denied) return denied;

  const targetId = new URL(req.url).searchParams.get("targetId");
  if (!targetId || !isUuid(targetId)) {
    return NextResponse.json({ ok: false, error: "Valid targetId required." }, { status: 400 });
  }

  await getDb()
    .delete(familyReviews)
    .where(
      and(
        eq(familyReviews.primaryUserId, ctx.effectiveUserId),
        eq(familyReviews.reviewerUserId, ctx.user.id),
        eq(familyReviews.targetUserId, targetId)
      )
    );
  return NextResponse.json({ ok: true });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const DELETE = safeRoute(handleDELETE);
