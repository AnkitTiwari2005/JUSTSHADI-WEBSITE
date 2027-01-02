import { NextResponse } from "next/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { notifications, pushTokens } from "@justshadi/db";
import { checkRateLimit, getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { maskNotificationNames } from "@/lib/notification-names";
import { forbidStaff } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, items: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const db = getDb();
  const items = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, ctx.user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(30);

  return NextResponse.json({ ok: true, items: await maskNotificationNames(db, items) });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  if (!checkRateLimit(`pushtoken:${ctx.user.id}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many requests." }, { status: 429 });
  }
  const body = await readJsonBody<{ expoPushToken?: string; platform?: string }>(req, 4 * 1024);
  const token = typeof body?.expoPushToken === "string" ? body.expoPushToken.trim() : "";
  // Only genuine Expo tokens are accepted: arbitrary strings were stored (and later used as notification targets).
  if (!/^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{10,200}\]$/.test(token)) {
    return NextResponse.json({ ok: false, error: "Valid push token required." }, { status: 422 });
  }

  const db = getDb();
  const userId = ctx.user.id;
  // Re-registering a token that currently belongs to someone else moves it to this account (device hand-over / re-login),
  // which is legitimate, but it is audited so a token-takeover attempt leaves a trail.
  const [prior] = await db.select({ userId: pushTokens.userId }).from(pushTokens).where(eq(pushTokens.expoPushToken, token)).limit(1);
  await db.transaction(async (tx) => {
    await tx
      .insert(pushTokens)
      .values({ userId, expoPushToken: token, platform: body?.platform === "ios" ? "ios" : "android" })
      .onConflictDoUpdate({ target: pushTokens.expoPushToken, set: { userId, updatedAt: new Date() } });
    // Keep only the 5 most recent devices per account.
    const mine = await tx.select({ id: pushTokens.id }).from(pushTokens).where(eq(pushTokens.userId, userId)).orderBy(asc(pushTokens.updatedAt));
    if (mine.length > 5) {
      await tx.delete(pushTokens).where(inArray(pushTokens.id, mine.slice(0, mine.length - 5).map((r) => r.id)));
    }
  });
  if (prior && prior.userId !== userId) {
    await writeAuditLog(userId, "PUSH_TOKEN_REASSIGNED", "push_tokens", null, { fromUserId: prior.userId });
  }

  return NextResponse.json({ ok: true });
}

async function handleDELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: true });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;

  const { searchParams } = new URL(req.url);
  const body = await readJsonBody<{ expoPushToken?: string; all?: boolean }>(req, 4 * 1024);
  const tokenRaw = typeof body?.expoPushToken === "string" ? body.expoPushToken.trim() : (searchParams.get("expoPushToken") ?? "").trim();
  const db = getDb();

  if (tokenRaw && /^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{10,200}\]$/.test(tokenRaw)) {
    await db.delete(pushTokens).where(and(eq(pushTokens.userId, ctx.user.id), eq(pushTokens.expoPushToken, tokenRaw)));
  } else {
    // Fallback on logout when client didn't retain token string: revoke all tokens belonging to this signed-in user.
    await db.delete(pushTokens).where(eq(pushTokens.userId, ctx.user.id));
  }
  return NextResponse.json({ ok: true });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
export const DELETE = safeRoute(handleDELETE);
