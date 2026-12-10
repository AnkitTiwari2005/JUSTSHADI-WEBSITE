import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { notifications, pushTokens } from "@justshadi/db";
import { getSessionContext, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, items: [] });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const items = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, ctx.user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(30);

  return NextResponse.json({ ok: true, items });
}

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const body = await readJsonBody<{ expoPushToken?: string; platform?: string }>(req);
  if (!body?.expoPushToken || typeof body.expoPushToken !== "string" || body.expoPushToken.length < 10) {
    return NextResponse.json({ ok: false, error: "Valid push token required." }, { status: 422 });
  }

  const db = getDb();
  await db
    .insert(pushTokens)
    .values({
      userId: ctx.user.id,
      expoPushToken: body.expoPushToken.slice(0, 240),
      platform: body.platform === "ios" ? "ios" : "android",
    })
    .onConflictDoUpdate({
      target: pushTokens.expoPushToken,
      set: { userId: ctx.user.id, updatedAt: new Date() },
    });

  return NextResponse.json({ ok: true });
}
