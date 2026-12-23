import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { users } from "@justshadi/db";
import type { getDb } from "@/lib/db";

export const MAX_FAILED_ATTEMPTS = 8;
export const LOCK_MINUTES = 15;

/**
 * Counts a password attempt BEFORE the password is checked, in one guarded UPDATE. Checking first and recording the
 * failure afterwards let a parallel burst verify many more guesses than the limit, because hashing takes a while.
 * Returns false when the account is locked; call `clearLoginAttempts` once the password proves correct.
 */
export async function reserveLoginAttempt(db: ReturnType<typeof getDb>, userId: string): Promise<boolean> {
  const next = sql`CASE WHEN ${users.lockedUntil} < now() THEN 1 ELSE ${users.failedLoginAttempts} + 1 END`;
  const rows = await db
    .update(users)
    .set({
      failedLoginAttempts: next,
      lockedUntil: sql`CASE WHEN (${next}) >= ${MAX_FAILED_ATTEMPTS} THEN now() + (${LOCK_MINUTES} * interval '1 minute') ELSE NULL END`,
    })
    .where(and(eq(users.id, userId), or(isNull(users.lockedUntil), lt(users.lockedUntil, sql`now()`))))
    .returning({ id: users.id });
  return rows.length > 0;
}

export async function clearLoginAttempts(db: ReturnType<typeof getDb>, userId: string, extra: { passwordHash?: string } = {}) {
  await db
    .update(users)
    .set({ failedLoginAttempts: 0, lockedUntil: null, ...extra })
    .where(eq(users.id, userId));
}
