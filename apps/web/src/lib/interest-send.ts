import { and, count, eq, gte, or, sql } from "drizzle-orm";
import { interests } from "@justshadi/db";
import type { getDb } from "./db";

type Db = ReturnType<typeof getDb>;
export type InterestSendOutcome =
  | { kind: "quota"; limit: number }
  | { kind: "exists"; status: string }
  | { kind: "ok"; row: typeof interests.$inferSelect | undefined };

/**
 * The ONE way an interest is created. Quota check + duplicate check + insert run as a single unit serialized per sender
 * (transaction-scoped advisory lock), so N parallel requests — from /interests OR /swipe — cannot all read "used = 0".
 *
 * `monthlyLimit` must be resolved by the caller BEFORE calling this (it needs its own pooled connection; resolving it
 * inside the transaction would hold one connection while waiting for another and can starve the pool).
 */
export async function createInterestAtomic(
  db: Db,
  p: { senderId: string; receiverId: string; actingDelegateId: string | null; message: string | null; monthlyLimit: number | null }
): Promise<InterestSendOutcome> {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  try {
    return await db.transaction(async (tx): Promise<InterestSendOutcome> => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`interest-send:${p.senderId}`}))`);
      if (p.monthlyLimit) {
        const [used] = await tx
          .select({ value: count() })
          .from(interests)
          .where(and(eq(interests.senderId, p.senderId), gte(interests.createdAt, monthStart)));
        if (Number(used?.value ?? 0) >= p.monthlyLimit) return { kind: "quota", limit: p.monthlyLimit };
      }
      const [existing] = await tx
        .select()
        .from(interests)
        .where(
          or(
            and(eq(interests.senderId, p.senderId), eq(interests.receiverId, p.receiverId)),
            and(eq(interests.senderId, p.receiverId), eq(interests.receiverId, p.senderId))
          )
        )
        .limit(1);
      if (existing) return { kind: "exists", status: existing.status };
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
      return { kind: "ok", row };
    });
  } catch (err) {
    const code = (err as { code?: string; cause?: { code?: string } })?.code ?? (err as { cause?: { code?: string } })?.cause?.code;
    if (code === "23505") return { kind: "exists", status: "pending" };
    throw err;
  }
}
