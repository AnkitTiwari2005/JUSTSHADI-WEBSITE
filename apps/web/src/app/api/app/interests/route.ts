import { NextResponse } from "next/server";
import { and, desc, eq, or } from "drizzle-orm";
import { chatThreads, interests, notifications, profiles, shortlists, userBlocks, users } from "@justshadi/db";
import { checkRateLimit, getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { requirePhoneVerified, discoverableOnly, forbidStaff } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { createInterestAtomic } from "@/lib/interest-send";
import { dispatchExpoPushForUser } from "@/lib/push-sender";
import { getDirectoryProfiles, getMemberQuotaSummary } from "@/lib/profile-service";
import { toMemberCard } from "@/lib/profile-cards";
import { safeRoute } from "@/lib/api-safe";
import { publicName } from "@justshadi/shared";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleGET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const db = getDb();
  const [allProfiles, rows, slRows, quotas] = await Promise.all([
    getDirectoryProfiles({ viewerUserId: ctx.effectiveUserId }),
    db
      .select()
      .from(interests)
      .where(or(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, ctx.effectiveUserId)))
      .orderBy(desc(interests.createdAt)),
    db.select().from(shortlists).where(eq(shortlists.userId, ctx.effectiveUserId)),
    getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode),
  ]);
  const profileMap = new Map(allProfiles.map((p) => [p.userId, toMemberCard(p)]));

  const sent: unknown[] = [];
  const received: unknown[] = [];
  const accepted: unknown[] = [];
  const declined: unknown[] = [];

  for (const r of rows) {
    const isSender = r.senderId === ctx.effectiveUserId;
    const otherId = isSender ? r.receiverId : r.senderId;
    const profile = profileMap.get(otherId) ?? null;
    const entry = {
      id: r.id,
      status: r.status,
      direction: isSender ? "SENT" : "RECEIVED",
      message: r.message,
      createdAt: r.createdAt.toISOString(),
      respondedAt: r.respondedAt?.toISOString() ?? null,
      profile,
    };

    if (r.status === "ACCEPTED") {
      accepted.push(entry);
    } else if (r.status === "DECLINED" || r.status === "WITHDRAWN") {
      declined.push(entry);
    } else if (isSender) {
      sent.push(entry);
    } else {
      received.push(entry);
    }
  }

  const shortlisted = slRows.map((s) => profileMap.get(s.targetId)).filter(Boolean);
  return NextResponse.json({
    ok: true,
    quotas,
    sent,
    received,
    accepted,
    declined,
    shortlisted,
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to send an interest." }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canRespondInterest) {
    return NextResponse.json(
      { ok: false, error: "The member has not given you permission to send or answer Interests." },
      { status: 403 }
    );
  }

  const unverified = requirePhoneVerified(ctx);
  if (unverified) return unverified;
  if (!checkRateLimit(`interest:${ctx.effectiveUserId}`, 40, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "You are sending interests too quickly. Please try again later." }, { status: 429 });
  }

  const body = await readJsonBody<{ targetId?: string; message?: string }>(req, 8 * 1024);
  if (!body || typeof body.targetId !== "string" || !UUID_RE.test(body.targetId) || body.targetId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Invalid recipient." }, { status: 422 });
  }
  if (body.message !== undefined && body.message !== null && typeof body.message !== "string") {
    return NextResponse.json({ ok: false, error: "Message must be text." }, { status: 422 });
  }

  const db = getDb();
  // The recipient must be a live, visible member: suspended / paused / deleted-pending / staff accounts cannot be messaged.
  const [targetProfile] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(profiles.userId, body.targetId), eq(profiles.isPaused, false), eq(users.accountStatus, "ACTIVE"), eq(users.role, "MEMBER"), discoverableOnly()))
    .limit(1);
  if (!targetProfile) {
    return NextResponse.json({ ok: false, error: "Recipient profile not found." }, { status: 404 });
  }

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
    return NextResponse.json({ ok: false, error: "Cannot send an interest to a blocked profile." }, { status: 403 });
  }
  const planQuotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);
  const outcome = await createInterestAtomic(db, {
    senderId: ctx.effectiveUserId,
    receiverId: body.targetId,
    actingDelegateId: ctx.actingAsDelegate ? ctx.user.id : null,
    message: body.message?.trim().slice(0, 300) || null,
    monthlyLimit: planQuotas.monthlyInterestLimit,
  });

  if (outcome.kind === "quota") {
    return NextResponse.json(
      {
        ok: false,
        error: `Monthly limit (${outcome.limit}) reached on ${planQuotas.planName}. Upgrade to Silver/Gold for more outreach.`,
      },
      { status: 402 }
    );
  }
  if (outcome.kind === "cooldown") {
    return NextResponse.json(
      { ok: false, error: "You have sent this person several requests recently. Please give them time and try again later." },
      { status: 429 }
    );
  }
  if (outcome.kind === "exists") {
    return NextResponse.json({ ok: false, error: `Interest is already ${outcome.status.toLowerCase()}.` }, { status: 409 });
  }
  const created = outcome.row;

  if (outcome.resent && created?.id) {
    await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.userId, body.targetId),
          eq(notifications.kind, "INTEREST_RECEIVED"),
          eq(notifications.href, `/app/interests?i=${created.id}`)
        )
      );
  }

  await db.insert(notifications).values({
    userId: body.targetId,
    actorId: ctx.effectiveUserId,
    kind: "INTEREST_RECEIVED",
    title: `${publicName(ctx.profile?.firstName, ctx.profile?.lastName, "A verified member")} ${outcome.resent ? "re-sent an interest request" : "sent an interest request"}`,
    body: body.message?.trim().slice(0, 140) || "Review profile and respond inside Interests Hub.",
    // The interest id in the link lets "undo" remove exactly this notification and nobody else's.
    href: created?.id ? `/app/interests?i=${created.id}` : "/app/interests",
  });
  await dispatchExpoPushForUser(db, body.targetId, {
    title: `${publicName(ctx.profile?.firstName, ctx.profile?.lastName, "A verified member")} ${outcome.resent ? "re-sent an interest request" : "sent an interest request"}`,
    body: body.message?.trim().slice(0, 140) || "Review profile and respond inside Interests Hub.",
    data: { kind: "INTEREST_RECEIVED", href: created?.id ? `/app/interests?i=${created.id}` : "/app/interests" },
  });

  await writeAuditLog(ctx.user.id, outcome.resent ? "INTEREST_RESENT" : "INTEREST_SENT", "interests", created?.id ?? null);
  return NextResponse.json({ ok: true, interest: created, resent: Boolean(outcome.resent) });
}

async function handlePATCH(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canRespondInterest) {
    return NextResponse.json(
      { ok: false, error: "Delegate lacks permission to accept or decline interests." },
      { status: 403 }
    );
  }

  const body = await readJsonBody<{ interestId?: string; status?: "ACCEPTED" | "DECLINED" | "WITHDRAWN" }>(req);
  if (
    !body?.interestId ||
    !UUID_RE.test(body.interestId) ||
    (body.status !== "ACCEPTED" && body.status !== "DECLINED" && body.status !== "WITHDRAWN")
  ) {
    return NextResponse.json({ ok: false, error: "Valid interestId and status are required." }, { status: 422 });
  }

  const unverified = requirePhoneVerified(ctx);
  if (unverified) return unverified;

  const db = getDb();
  const [row] = await db.select().from(interests).where(eq(interests.id, body.interestId)).limit(1);
  if (!row) return NextResponse.json({ ok: false, error: "Interest not found." }, { status: 404 });

  if (body.status === "WITHDRAWN" && row.senderId !== ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Only the sender can withdraw an interest." }, { status: 403 });
  }
  if ((body.status === "ACCEPTED" || body.status === "DECLINED") && row.receiverId !== ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Only the receiver can accept or decline." }, { status: 403 });
  }

  // State machine: only a PENDING interest can move. The guarded UPDATE is atomic, so two racing taps (or a
  // decline after an accept) cannot both succeed, and an accepted match can no longer be silently flipped back.
  const nextStatus = body.status;
  const moved = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(interests)
      .set({ status: nextStatus, respondedAt: new Date() })
      .where(and(eq(interests.id, row.id), eq(interests.status, "PENDING")))
      .returning({ id: interests.id });
    if (!updated) return false;
    if (nextStatus === "ACCEPTED") {
      const [a, b] = [row.senderId, row.receiverId].sort() as [string, string];
      await tx.insert(chatThreads).values({ userAId: a, userBId: b }).onConflictDoNothing();
    }
    return true;
  });
  if (!moved) {
    return NextResponse.json(
      { ok: false, error: "This interest has already been answered or withdrawn." },
      { status: 409 }
    );
  }

  if (body.status === "ACCEPTED") {
    await db.insert(notifications).values({
      userId: row.senderId,
      actorId: ctx.effectiveUserId,
      kind: "INTEREST_ACCEPTED",
      title: `${publicName(ctx.profile?.firstName, ctx.profile?.lastName, "Your match")} accepted your interest!`,
      body: "Contact card & 1-to-1 Safe Chat are now unlocked.",
      href: "/app/chat",
    });
    await dispatchExpoPushForUser(db, row.senderId, {
      title: `${publicName(ctx.profile?.firstName, ctx.profile?.lastName, "Your match")} accepted your interest!`,
      body: "Contact card & 1-to-1 Safe Chat are now unlocked.",
      data: { kind: "INTEREST_ACCEPTED", href: "/app/chat" },
    });
  }

  await writeAuditLog(ctx.user.id, `INTEREST_${body.status}`, "interests", row.id);
  return NextResponse.json({ ok: true, status: body.status });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const PATCH = safeRoute(handlePATCH);
