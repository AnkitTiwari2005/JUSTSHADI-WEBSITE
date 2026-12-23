import { and, count, eq, gte, sql } from "drizzle-orm";
import { notifications, profileViews } from "@justshadi/db";
import { getDb } from "./db";

/**
 * Atomically checks the member's daily profile-view quota and records the view.
 *
 * The quota used to be read first and the view written later (after the response), so a burst of parallel requests all saw
 * "under the limit" and exceeded it. Here a per-viewer advisory lock serialises check + insert in one transaction.
 * A profile already viewed within the last hour is allowed without costing another view.
 */
export async function reserveProfileView(args: {
  viewerId: string;
  viewedId: string;
  viewerFirstName: string;
  dailyLimit: number | null;
}): Promise<{ allowed: boolean }> {
  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"pv:" + args.viewerId}, 0))`);
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const [recent] = await tx
      .select({ value: count() })
      .from(profileViews)
      .where(and(eq(profileViews.viewerId, args.viewerId), eq(profileViews.viewedId, args.viewedId), gte(profileViews.viewedAt, hourAgo)));
    if (Number(recent?.value ?? 0) > 0) return { allowed: true };

    if (args.dailyLimit && args.dailyLimit > 0) {
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const [used] = await tx
        .select({ value: count() })
        .from(profileViews)
        .where(and(eq(profileViews.viewerId, args.viewerId), gte(profileViews.viewedAt, dayAgo)));
      if (Number(used?.value ?? 0) >= args.dailyLimit) return { allowed: false };
    }

    await tx.insert(profileViews).values({ viewerId: args.viewerId, viewedId: args.viewedId });
    await tx.insert(notifications).values({
      userId: args.viewedId,
      actorId: args.viewerId,
      kind: "PROFILE_VIEW",
      title: `${args.viewerFirstName} viewed your profile`,
      body: "Open Who Viewed You or Matches to inspect compatibility.",
      href: `/app/profile/${args.viewerId}`,
    });
    return { allowed: true };
  });
}
