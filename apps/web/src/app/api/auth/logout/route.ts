import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { pushTokens, sessions } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import { clearSessionCookies, getSessionContext, readJsonBody } from "@/lib/auth";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  try {
    if (hasDatabase()) {
      const ctx = await getSessionContext(req);
      if (ctx) {
        const db = getDb();
        await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, ctx.sessionId));
        const body = await readJsonBody<{ expoPushToken?: string }>(req, 4 * 1024).catch(() => null);
        const token = typeof body?.expoPushToken === "string" ? body.expoPushToken.trim() : "";
        if (/^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{10,200}\]$/.test(token)) {
          await db.delete(pushTokens).where(and(eq(pushTokens.userId, ctx.user.id), eq(pushTokens.expoPushToken, token)));
        }
      }
    }
    await clearSessionCookies();
    return NextResponse.json({ ok: true });
  } catch {
    await clearSessionCookies();
    return NextResponse.json({ ok: true });
  }
}

export const POST = safeRoute(handlePOST);
