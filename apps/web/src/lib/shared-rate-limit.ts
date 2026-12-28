/**
 * Request limits that hold across server instances.
 *
 * `checkRateLimit` counts inside one process. On a serverless host a caller spread over many instances gets many times
 * the limit, so the costly anonymous and upload routes also count in the database. The in-process check runs first:
 * a flood it already refuses never reaches the database.
 *
 * If the database or the table is unavailable the request is allowed (the in-process limit still applied): a
 * counter must never be the reason the site is down.
 */
import { createHash } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { rateLimitCounters } from "@justshadi/db";
import { checkRateLimit } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

let warned = false;

/** Sliding estimate over two fixed windows, the same shape as the in-process limiter. */
export async function countSharedHit(db: ReturnType<typeof getDb>, key: string, max: number, windowMs: number, now = Date.now()): Promise<boolean> {
  // Keys contain client addresses, so only their keyed hash is stored.
  const bucketKey = createHash("sha256").update(`${process.env.SESSION_SECRET ?? ""}|${key}`).digest("hex");
  const start = now - (now % windowMs);
  const [previous] = await db
    .select({ hits: rateLimitCounters.hits })
    .from(rateLimitCounters)
    .where(and(eq(rateLimitCounters.bucketKey, bucketKey), eq(rateLimitCounters.windowStart, new Date(start - windowMs))))
    .limit(1);
  const carried = (previous?.hits ?? 0) * (1 - (now - start) / windowMs);
  const room = Math.ceil(max - carried);
  if (room <= 0) return false;
  // One statement, so concurrent requests cannot both take the last place. No row comes back once the window is full.
  const counted = await db
    .insert(rateLimitCounters)
    .values({ bucketKey, windowStart: new Date(start) })
    .onConflictDoUpdate({
      target: [rateLimitCounters.bucketKey, rateLimitCounters.windowStart],
      set: { hits: sql`${rateLimitCounters.hits} + 1` },
      setWhere: lt(rateLimitCounters.hits, room),
    })
    .returning({ hits: rateLimitCounters.hits });
  return counted.length > 0;
}

export async function checkSharedRateLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  if (!checkRateLimit(key, max, windowMs)) return false;
  if (!hasDatabase()) return true;
  try {
    return await countSharedHit(getDb(), key, max, windowMs);
  } catch (err) {
    if (!warned) {
      warned = true;
      console.warn("[rate-limit] shared counter unavailable, limiting per instance only:", err instanceof Error ? err.message : err);
    }
    return true;
  }
}
