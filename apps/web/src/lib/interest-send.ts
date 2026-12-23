import { and, count, eq, gte, inArray, or, sql } from "drizzle-orm";
import { istMonthStart } from "./time";
import { interests } from "@justshadi/db";
import type { getDb } from "./db";

type Db = ReturnType<typeof getDb>;
export type InterestSendOutcome =
  | { kind: "quota"; limit: number }
  | { kind: "exists"; status: string }
  | { kind: "ok"; row: typeof interests.$inferSelect | undefined; resent?: boolean };

/**
 * The ONE way an interest is created or re-sent. Serializes per sender (monthly quota) and per member pair so
 * parallel requests from /interests OR /swipe cannot race. Active PENDING/ACCEPTED rows block duplicates (409),
 * while closed DECLINED/WITHDRAWN pairs may be re-sent safely within the caller's monthly quota.
 */
export async function createInterestAtomic(
  db: Db,
  p: { senderId: string; receiverId: string; actingDelegateId: string | null; message: string | null; monthlyLimit: number | null }
): Promise<InterestSendOutcome> {
  const now = new Date();
  const monthStart = istMonthStart(now);
  const [pairA, pairB] = [p.senderId, p.receiverId].sort();
  try {
    return await db.transaction(async (tx): Promise<InterestSendOutcome> => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`interest-send:${p.senderId}`}))`);
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`interest-pair:${pairA}:${pairB}`}))`);

      const existingRows = await tx
        .select()
        .from(interests)
        .where(
          or(
            and(eq(interests.senderId, p.senderId), eq(interests.receiverId, p.receiverId)),
            and(eq(interests.senderId, p.receiverId), eq(interests.receiverId, p.senderId))
          )
        );
      const blocking = existingRows.find((r) => r.status === "PENDING" || r.status === "ACCEPTED");
      if (blocking) return { kind: "exists", status: blocking.status };

      if (p.monthlyLimit) {
        const [used] = await tx
          .select({ value: count() })
          .from(interests)
          .where(and(eq(interests.senderId, p.senderId), gte(interests.createdAt, monthStart)));
        if (Number(used?.value ?? 0) >= p.monthlyLimit) return { kind: "quota", limit: p.monthlyLimit };
      }

      const sameDirClosed = existingRows.find(
        (r) => r.senderId === p.senderId && (r.status === "DECLINED" || r.status === "WITHDRAWN")
      );
      const otherClosedIds = existingRows
        .filter((r) => r.id !== sameDirClosed?.id && (r.status === "DECLINED" || r.status === "WITHDRAWN"))
        .map((r) => r.id);

      if (otherClosedIds.length > 0) {
        await tx.delete(interests).where(inArray(interests.id, otherClosedIds));
      }

      if (sameDirClosed) {
        const [row] = await tx
          .update(interests)
          .set({
            actingDelegateId: p.actingDelegateId,
            status: "PENDING",
            message: p.message,
            createdAt: now,
            respondedAt: null,
          })
          .where(eq(interests.id, sameDirClosed.id))
          .returning();
        return { kind: "ok", row, resent: true };
      }

      const [row] = await tx
        .insert(interests)
        .values({
          senderId: p.senderId,
          receiverId: p.receiverId,
          actingDelegateId: p.actingDelegateId,
          status: "PENDING",
          message: p.message,
        })
        .returning();
      return { kind: "ok", row, resent: otherClosedIds.length > 0 };
    });
  } catch (err) {
    const code = (err as { code?: string; cause?: { code?: string } })?.code ?? (err as { cause?: { code?: string } })?.cause?.code;
    if (code === "23505") return { kind: "exists", status: "pending" };
    throw err;
  }
}
