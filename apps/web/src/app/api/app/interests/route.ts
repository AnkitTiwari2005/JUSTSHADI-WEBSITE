import { NextResponse } from "next/server";
import { and, desc, eq, or } from "drizzle-orm";
import { chatThreads, interests, notifications, profiles, shortlists, userBlocks } from "@justshadi/db";
import { getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { getDirectoryProfiles, getMemberQuotaSummary } from "@/lib/profile-service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const allProfiles = await getDirectoryProfiles({ viewerUserId: ctx.effectiveUserId });
  const profileMap = new Map(allProfiles.map((p) => [p.userId, p]));

  const rows = await db
    .select()
    .from(interests)
    .where(or(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, ctx.effectiveUserId)))
    .orderBy(desc(interests.createdAt));

  const slRows = await db.select().from(shortlists).where(eq(shortlists.userId, ctx.effectiveUserId));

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
  const quotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);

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

export async function POST(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in to send an interest." }, { status: 401 });

  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canRespondInterest) {
    return NextResponse.json(
      { ok: false, error: "Your Family Mode delegate permissions allow Shortlisting only, not sending Interests." },
      { status: 403 }
    );
  }

  const body = await readJsonBody<{ targetId?: string; message?: string }>(req);
  if (!body?.targetId || !UUID_RE.test(body.targetId) || body.targetId === ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Invalid recipient." }, { status: 422 });
  }

  const db = getDb();
  const [targetProfile] = await db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.userId, body.targetId)).limit(1);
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
  const quotas = await getMemberQuotaSummary(ctx.effectiveUserId, ctx.activePlanCode);
  if (quotas.monthlyInterestLimit && quotas.interestsUsedThisMonth >= quotas.monthlyInterestLimit) {
    return NextResponse.json(
      {
        ok: false,
        error: `Monthly limit (${quotas.monthlyInterestLimit}) reached on ${quotas.planName}. Upgrade to Silver/Gold for more outreach.`,
      },
      { status: 402 }
    );
  }

  const [existing] = await db
    .select()
    .from(interests)
    .where(
      or(
        and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, body.targetId)),
        and(eq(interests.senderId, body.targetId), eq(interests.receiverId, ctx.effectiveUserId))
      )
    )
    .limit(1);

  if (existing) {
    return NextResponse.json({ ok: false, error: `Interest is already ${existing.status.toLowerCase()}.` }, { status: 409 });
  }

  const [created] = await db
    .insert(interests)
    .values({
      senderId: ctx.effectiveUserId,
      receiverId: body.targetId,
      actingDelegateId: ctx.actingAsDelegate ? ctx.user.id : null,
      status: "PENDING",
      message: body.message?.trim().slice(0, 300) || null,
    })
    .returning();

  await db.insert(notifications).values({
    userId: body.targetId,
    kind: "INTEREST_RECEIVED",
    title: `${ctx.profile?.firstName ?? "A verified member"} sent an interest request`,
    body: body.message?.trim().slice(0, 140) || "Review profile and respond inside Interests Hub.",
    href: "/app/interests",
  });

  await writeAuditLog(ctx.user.id, "INTEREST_SENT", "interests", created?.id ?? null);
  return NextResponse.json({ ok: true, interest: created });
}

export async function PATCH(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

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

  const db = getDb();
  const [row] = await db.select().from(interests).where(eq(interests.id, body.interestId)).limit(1);
  if (!row) return NextResponse.json({ ok: false, error: "Interest not found." }, { status: 404 });

  if (body.status === "WITHDRAWN" && row.senderId !== ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Only the sender can withdraw an interest." }, { status: 403 });
  }
  if ((body.status === "ACCEPTED" || body.status === "DECLINED") && row.receiverId !== ctx.effectiveUserId) {
    return NextResponse.json({ ok: false, error: "Only the receiver can accept or decline." }, { status: 403 });
  }

  await db
    .update(interests)
    .set({ status: body.status, respondedAt: new Date() })
    .where(eq(interests.id, row.id));

  if (body.status === "ACCEPTED") {
    const [a, b] = [row.senderId, row.receiverId].sort() as [string, string];
    await db.insert(chatThreads).values({ userAId: a, userBId: b }).onConflictDoNothing();
    await db.insert(notifications).values({
      userId: row.senderId,
      kind: "INTEREST_ACCEPTED",
      title: `${ctx.profile?.firstName ?? "Your match"} accepted your interest!`,
      body: "Contact card & 1-to-1 Safe Chat are now unlocked.",
      href: "/app/chat",
    });
  }

  await writeAuditLog(ctx.user.id, `INTEREST_${body.status}`, "interests", row.id);
  return NextResponse.json({ ok: true, status: body.status });
}
