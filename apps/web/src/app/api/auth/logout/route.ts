import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { sessions } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import { clearSessionCookies, getSessionContext } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    if (hasDatabase()) {
      const ctx = await getSessionContext(req);
      if (ctx) {
        const db = getDb();
        await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, ctx.sessionId));
      }
    }
    await clearSessionCookies();
    return NextResponse.json({ ok: true });
  } catch {
    await clearSessionCookies();
    return NextResponse.json({ ok: true });
  }
}
