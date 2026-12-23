import { NextResponse } from "next/server";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { chatMessages, chatThreads, interests, notifications, profiles, userBlocks, users } from "@justshadi/db";
import { checkRateLimit, getSessionContext, readJsonBody } from "@/lib/auth";
import { forbidStaff, requirePhoneVerified } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function filterReadableThreads<T extends { userAId: string; userBId: string }>(
  db: ReturnType<typeof getDb>,
  me: string,
  all: T[]
): Promise<T[]> {
  if (all.length === 0) return all;
  const peerOf = (t: T) => (t.userAId === me ? t.userBId : t.userAId);
  const peerIds = [...new Set(all.map(peerOf))];
  const [peerUsers, blocks, accepted] = await Promise.all([
    db.select({ id: users.id, status: users.accountStatus }).from(users).where(inArray(users.id, peerIds)),
    db
      .select({ blockerId: userBlocks.blockerId, blockedId: userBlocks.blockedId })
      .from(userBlocks)
      .where(or(and(eq(userBlocks.blockerId, me), inArray(userBlocks.blockedId, peerIds)), and(eq(userBlocks.blockedId, me), inArray(userBlocks.blockerId, peerIds)))),
    db
      .select({ senderId: interests.senderId, receiverId: interests.receiverId })
      .from(interests)
      .where(
        and(
          eq(interests.status, "ACCEPTED"),
          or(and(eq(interests.senderId, me), inArray(interests.receiverId, peerIds)), and(eq(interests.receiverId, me), inArray(interests.senderId, peerIds)))
        )
      ),
  ]);
  const active = new Set(peerUsers.filter((u) => u.status === "ACTIVE").map((u) => u.id));
  const blockedPeers = new Set(blocks.map((b) => (b.blockerId === me ? b.blockedId : b.blockerId)));
  const matchedPeers = new Set(accepted.map((i) => (i.senderId === me ? i.receiverId : i.senderId)));
  return all.filter((t) => {
    const peer = peerOf(t);
    return active.has(peer) && !blockedPeers.has(peer) && matchedPeers.has(peer);
  });
}

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, threads: [], messages: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  // Reading a conversation needs the same delegate permission as writing in it.
  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canChat) {
    return NextResponse.json({ ok: false, error: "Delegate permission cannot access chat." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const activeThreadId = searchParams.get("threadId");
  const requestedPeerId = searchParams.get("peerId");
  const db = getDb();

  if (requestedPeerId && UUID_RE.test(requestedPeerId) && requestedPeerId !== ctx.effectiveUserId) {
    const [acc] = await db
      .select()
      .from(interests)
      .where(
        and(
          eq(interests.status, "ACCEPTED"),
          or(
            and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, requestedPeerId)),
            and(eq(interests.senderId, requestedPeerId), eq(interests.receiverId, ctx.effectiveUserId))
          )
        )
      )
      .limit(1);
    if (acc) {
      const [a, b] = [ctx.effectiveUserId, requestedPeerId].sort() as [string, string];
      await db.insert(chatThreads).values({ userAId: a, userBId: b }).onConflictDoNothing();
    }
  }

  const allThreads = await db
    .select()
    .from(chatThreads)
    .where(or(eq(chatThreads.userAId, ctx.effectiveUserId), eq(chatThreads.userBId, ctx.effectiveUserId)))
    .orderBy(desc(chatThreads.lastMessageAt));

  // Same rules as sending: a thread is only visible while the interest is still mutually accepted, the other member is
  // active, and neither side has blocked the other. (Reads used to skip all three, so a blocked person could keep reading.)
  const threads = await filterReadableThreads(db, ctx.effectiveUserId, allThreads);

  const peerIds = threads.map((t) => (t.userAId === ctx.effectiveUserId ? t.userBId : t.userAId));
  const peerRows = peerIds.length ? await db.select().from(profiles).where(inArray(profiles.userId, peerIds)) : [];
  const peerById = new Map(peerRows.map((p) => [p.userId, p]));
  const enriched = [];
  for (const t of threads) {
    const peerId = t.userAId === ctx.effectiveUserId ? t.userBId : t.userAId;
    const peer = peerById.get(peerId);
    enriched.push({
      id: t.id,
      peerId,
      peerName: peer ? `${peer.firstName} ${peer.lastName[0] ?? ""}.` : "Verified Member",
      peerCity: peer?.citySlug ?? "",
      lastMessageAt: t.lastMessageAt.toISOString(),
    });
  }

  let messages: {
    id: string;
    senderId: string;
    isMine: boolean;
    actingDelegate: boolean;
    body: string;
    createdAt: string;
  }[] = [];

  const peerMatchThread = requestedPeerId ? enriched.find((t) => t.peerId === requestedPeerId)?.id : undefined;
  const targetThreadId = activeThreadId || peerMatchThread || enriched[0]?.id;
  if (targetThreadId) {
    const allowed = threads.find((t) => t.id === targetThreadId);
    if (allowed) {
      // Newest 300 only (was unbounded: a long-lived thread made every poll heavier and heavier), shown oldest-first.
      const msgRows = (
        await db
          .select()
          .from(chatMessages)
          .where(eq(chatMessages.threadId, targetThreadId))
          .orderBy(desc(chatMessages.createdAt))
          .limit(300)
      ).reverse();

      messages = msgRows.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        isMine: m.senderId === ctx.effectiveUserId,
        actingDelegate: Boolean(m.actingDelegateId),
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      }));
    }
  }

  return NextResponse.json({ ok: true, threads: enriched, messages, activeThreadId: targetThreadId ?? null });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canChat) {
    return NextResponse.json(
      { ok: false, error: "Parent delegate mode does not have Chat enabled for this profile." },
      { status: 403 }
    );
  }

  const unverified = requirePhoneVerified(ctx);
  if (unverified) return unverified;
  if (!checkRateLimit(`chat:${ctx.effectiveUserId}`, 60, 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "You are sending messages too quickly." }, { status: 429 });
  }

  const body = await readJsonBody<{ threadId?: string; peerId?: string; message?: string }>(req, 16 * 1024);
  const text = typeof body?.message === "string" ? body.message.trim() : "";
  if (!text || text.length > 2000) {
    return NextResponse.json({ ok: false, error: "Enter a message up to 2000 characters." }, { status: 422 });
  }

  const db = getDb();
  let threadId = body?.threadId && UUID_RE.test(body.threadId) ? body.threadId : undefined;
  let peerId = body?.peerId && UUID_RE.test(body.peerId) ? body.peerId : undefined;

  if (!threadId && peerId) {
    // Only allow opening chat with mutually accepted matches (or existing thread)
    const [acc] = await db
      .select()
      .from(interests)
      .where(
        and(
          eq(interests.status, "ACCEPTED"),
          or(
            and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, peerId)),
            and(eq(interests.senderId, peerId), eq(interests.receiverId, ctx.effectiveUserId))
          )
        )
      )
      .limit(1);
    if (!acc) {
      return NextResponse.json({ ok: false, error: "Safe Chat opens automatically once an interest is mutually accepted." }, { status: 403 });
    }
    const [a, b] = [ctx.effectiveUserId, peerId].sort() as [string, string];
    const [existingThread] = await db
      .select()
      .from(chatThreads)
      .where(and(eq(chatThreads.userAId, a), eq(chatThreads.userBId, b)))
      .limit(1);
    if (existingThread) {
      threadId = existingThread.id;
    } else {
      const [created] = await db.insert(chatThreads).values({ userAId: a, userBId: b }).returning();
      threadId = created?.id;
    }
  }

  if (!threadId) return NextResponse.json({ ok: false, error: "Thread or peer required." }, { status: 400 });

  const [thread] = await db.select().from(chatThreads).where(eq(chatThreads.id, threadId)).limit(1);
  if (!thread || (thread.userAId !== ctx.effectiveUserId && thread.userBId !== ctx.effectiveUserId)) {
    return NextResponse.json({ ok: false, error: "Forbidden chat thread." }, { status: 403 });
  }
  peerId = thread.userAId === ctx.effectiveUserId ? thread.userBId : thread.userAId;

  // A thread only stays writable while the match is still ACCEPTED and the other member is still an active account.
  // (Previously a thread kept working after a decline/withdraw and after the peer was suspended.)
  const [stillMatched] = await db
    .select({ id: interests.id })
    .from(interests)
    .where(
      and(
        eq(interests.status, "ACCEPTED"),
        or(
          and(eq(interests.senderId, ctx.effectiveUserId), eq(interests.receiverId, peerId)),
          and(eq(interests.senderId, peerId), eq(interests.receiverId, ctx.effectiveUserId))
        )
      )
    )
    .limit(1);
  const [peerUser] = await db.select({ status: users.accountStatus }).from(users).where(eq(users.id, peerId)).limit(1);
  if (!stillMatched || peerUser?.status !== "ACTIVE") {
    return NextResponse.json({ ok: false, error: "This conversation is no longer available." }, { status: 403 });
  }

  // Enforce Block safety
  const [blk] = await db
    .select()
    .from(userBlocks)
    .where(
      or(
        and(eq(userBlocks.blockerId, ctx.effectiveUserId), eq(userBlocks.blockedId, peerId)),
        and(eq(userBlocks.blockerId, peerId), eq(userBlocks.blockedId, ctx.effectiveUserId))
      )
    )
    .limit(1);
  if (blk) {
    return NextResponse.json({ ok: false, error: "Cannot message a blocked profile." }, { status: 403 });
  }

  const inserted = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(chatMessages)
      .values({
        threadId: thread.id,
        senderId: ctx.effectiveUserId,
        actingDelegateId: ctx.actingAsDelegate ? ctx.user.id : null,
        body: text,
      })
      .returning();
    await tx.update(chatThreads).set({ lastMessageAt: new Date() }).where(eq(chatThreads.id, thread.id));
    return row;
  });
  await db.insert(notifications).values({
    userId: peerId,
    actorId: ctx.effectiveUserId,
    kind: "CHAT_MESSAGE",
    title: `New message from ${ctx.profile?.firstName ?? "Verified Match"}`,
    body: text.slice(0, 120),
    href: `/app/chat?threadId=${thread.id}`,
  });

  return NextResponse.json({
    ok: true,
    message: {
      id: inserted?.id,
      senderId: ctx.effectiveUserId,
      isMine: true,
      actingDelegate: Boolean(ctx.actingAsDelegate),
      body: text,
      createdAt: (inserted?.createdAt ?? new Date()).toISOString(),
    },
  });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
