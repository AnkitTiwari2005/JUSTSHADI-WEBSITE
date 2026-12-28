import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { sql } from "drizzle-orm";
import { createTestDb } from "./testing-db.ts";
import * as s from "./schema.ts";

let t: Awaited<ReturnType<typeof createTestDb>>;
before(async () => {
  t = await createTestDb();
});
after(async () => {
  await t?.close();
});

test("the counter stops at the cap and returns no row once full", async () => {
  const hit = () =>
    t.db
      .insert(s.rateLimitCounters)
      .values({ bucketKey: "k", windowStart: new Date(0) })
      .onConflictDoUpdate({
        target: [s.rateLimitCounters.bucketKey, s.rateLimitCounters.windowStart],
        set: { hits: sql`${s.rateLimitCounters.hits} + 1` },
        setWhere: sql`${s.rateLimitCounters.hits} < 3`,
      })
      .returning({ hits: s.rateLimitCounters.hits });
  const rows = [];
  for (let i = 0; i < 5; i++) rows.push((await hit()).length);
  assert.deepEqual(rows, [1, 1, 1, 0, 0]);
});
