import { NextResponse } from "next/server";
import { and, count, desc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { chatMessages, chatThreads, interests, notifications, profiles, userBlocks, users } from "@justshadi/db";
import { checkRateLimit, getSessionContext, readJsonBody } from "@/lib/auth";
import { forbidStaff, requirePhoneVerified } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { dispatchExpoPushForUser } from "@/lib/push-sender";
import { safeRoute } from "@/lib/api-safe";
import { publicName } from "@justshadi/shared";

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
  const peerThreadId = requestedPeerId
    ? threads.find((t) => (t.userAId === ctx.effectiveUserId ? t.userBId : t.userAId) === requestedPeerId)?.id
    : undefined;
  const targetThreadId = activeThreadId || peerThreadId || threads[0]?.id;
  const readable = targetThreadId ? threads.some((t) => t.id === targetThreadId) : false;

  const threadIds = threads.map((t) => t.id);

  // Names, messages, and unread counts do not depend on each other: fetch them together.
  const [peerRows, latest, unreadRows] = await Promise.all([
    peerIds.length ? db.select().from(profiles).where(inArray(profiles.userId, peerIds)) : Promise.resolve([]),
    // Newest 300 only (was unbounded: a long-lived thread made every poll heavier and heavier).
    readable && targetThreadId
      ? db.select().from(chatMessages).where(eq(chatMessages.threadId, targetThreadId)).orderBy(desc(chatMessages.createdAt)).limit(300)
      : Promise.resolve([]),
    threadIds.length
      ? db
          .select({ threadId: chatMessages.threadId, n: count() })
          .from(chatMessages)
          .where(
            and(
              inArray(chatMessages.threadId, threadIds),
              ne(chatMessages.senderId, ctx.effectiveUserId),
              isNull(chatMessages.readAt)
            )
          )
          .groupBy(chatMessages.threadId)
      : Promise.resolve([]),
  ]);

  const peerById = new Map(peerRows.map((p) => [p.userId, p]));
  const unreadByThread = new Map(unreadRows.map((u) => [u.threadId, Number(u.n)]));
  const enriched = threads.map((t) => {
    const peerId = t.userAId === ctx.effectiveUserId ? t.userBId : t.userAId;
    const peer = peerById.get(peerId);
    return {
      id: t.id,
      peerId,
      peerName: publicName(peer?.firstName, peer?.lastName, "Verified Member"),
      peerCity: peer?.citySlug ?? "",
      peerVerified: Boolean(peer?.blueShieldVerified),
      unreadCount: unreadByThread.get(t.id) ?? 0,
      lastMessageAt: t.lastMessageAt.toISOString(),
    };
  });
  const totalUnreadCount = enriched.reduce((sum, item) => sum + item.unreadCount, 0);

  // Shown oldest-first.
  const messages = [...latest].reverse().map((m) => ({
    id: m.id,
    senderId: m.senderId,
    isMine: m.senderId === ctx.effectiveUserId,
    actingDelegate: Boolean(m.actingDelegateId),
    body: m.body,
    readAt: m.readAt?.toISOString() ?? null,
    createdAt: m.createdAt.toISOString(),
  }));

  return NextResponse.json({ ok: true, threads: enriched, messages, activeThreadId: targetThreadId ?? null, totalUnreadCount });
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
    title: `New message from ${publicName(ctx.profile?.firstName, ctx.profile?.lastName, "Verified Match")}`,
    body: text.slice(0, 120),
    href: `/app/chat?threadId=${thread.id}`,
  });
  await dispatchExpoPushForUser(db, peerId, {
    title: `New message from ${publicName(ctx.profile?.firstName, ctx.profile?.lastName, "Verified Match")}`,
    body: text.slice(0, 120),
    data: { kind: "CHAT_MESSAGE", href: `/app/chat?threadId=${thread.id}`, threadId: thread.id },
  });

  return NextResponse.json({
    ok: true,
    threadId: thread.id,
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

async function handlePATCH(req: Request) {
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

  const body = await readJsonBody<{ threadId?: string }>(req, 4 * 1024);
  if (!body?.threadId || !UUID_RE.test(body.threadId)) {
    return NextResponse.json({ ok: false, error: "Valid threadId is required." }, { status: 422 });
  }

  const db = getDb();
  const [thread] = await db.select().from(chatThreads).where(eq(chatThreads.id, body.threadId)).limit(1);
  if (!thread || (thread.userAId !== ctx.effectiveUserId && thread.userBId !== ctx.effectiveUserId)) {
    return NextResponse.json({ ok: false, error: "Forbidden chat thread." }, { status: 403 });
  }

  const updated = await db
    .update(chatMessages)
    .set({ readAt: new Date() })
    .where(and(eq(chatMessages.threadId, thread.id), ne(chatMessages.senderId, ctx.effectiveUserId), isNull(chatMessages.readAt)))
    .returning({ id: chatMessages.id });

  return NextResponse.json({ ok: true, markedRead: updated.length });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const PATCH = safeRoute(handlePATCH);
