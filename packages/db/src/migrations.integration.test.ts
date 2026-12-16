import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test, before, after } from "node:test";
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

const migrationsDir = join(import.meta.dirname, "..", "migrations");
const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();

test("hand-written migrations apply cleanly on top of the schema and are idempotent (run twice)", async () => {
  assert.ok(files.length >= 2);
  for (let round = 0; round < 2; round++) {
    for (const f of files) {
      const text = readFileSync(join(migrationsDir, f), "utf8");
      await t.client.exec(text);
    }
  }
});

test("every index created by a migration also exists in schema.ts (no drift between push and migrate)", async () => {
  const created = new Set<string>();
  for (const f of files) {
    for (const m of readFileSync(join(migrationsDir, f), "utf8").matchAll(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\s+(\w+)/gi)) {
      created.add(m[1]!);
    }
  }
  assert.ok(created.size > 5);
  const res = await t.db.execute(sql`SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`);
  const have = new Set((res.rows as { indexname: string }[]).map((r) => r.indexname));
  for (const name of created) assert.ok(have.has(name), `index ${name} exists`);
});

test("slot capacity is enforced by the database: a second active booking for one slot is rejected, a cancelled one is rebookable", async () => {
  const base = { slotDate: "2031-02-02", slotTime: "10:00", channel: "call", topic: "kundli", name: "n", mobile: "m" };
  await t.db.insert(s.consultationBookings).values({ ...base, bookingRef: "R1" });
  await assert.rejects(t.db.insert(s.consultationBookings).values({ ...base, bookingRef: "R2" }), (err: any) => {
    // drizzle >= 0.45 wraps the driver error: the SQLSTATE lives on `cause` (23505 = unique_violation).
    return (err?.cause?.code ?? err?.code) === "23505";
  });
  await t.db.execute(sql`UPDATE consultation_bookings SET status = 'CANCELLED' WHERE booking_ref = 'R1'`);
  await t.db.insert(s.consultationBookings).values({ ...base, bookingRef: "R3" });
});

test("a webhook event id can be recorded only once (idempotency key)", async () => {
  await t.db.insert(s.webhookEvents).values({ eventId: "evt_1" });
  const dup = await t.db.insert(s.webhookEvents).values({ eventId: "evt_1" }).onConflictDoNothing().returning();
  assert.equal(dup.length, 0);
});

test("ensureReferenceData provides every plan the FREE-subscription foreign key needs, is idempotent and never overwrites edits", async () => {
  const { ensureReferenceData } = await import("./reference-data.ts");
  const { eq } = await import("drizzle-orm");
  await ensureReferenceData(t.db);
  const plans = await t.db.select().from(s.membershipPlans);
  assert.ok(plans.some((p) => p.code === "FREE"));
  assert.equal((await t.db.select().from(s.platformSettings)).length, 1);
  // An admin edits a price; running bootstrap again (every deploy) must keep it.
  await t.db.update(s.membershipPlans).set({ monthlyInr: 4321 }).where(eq(s.membershipPlans.code, "GOLD"));
  await ensureReferenceData(t.db);
  const gold = (await t.db.select().from(s.membershipPlans).where(eq(s.membershipPlans.code, "GOLD")))[0];
  assert.equal(gold?.monthlyInr, 4321);
  assert.equal((await t.db.select().from(s.membershipPlans)).length, plans.length);
});
