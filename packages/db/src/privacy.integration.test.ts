import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { eq } from "drizzle-orm";
import { createTestDb } from "./testing-db.ts";
import * as s from "./schema.ts";
import { buildMemberDataExport, eraseMemberAccount, runRetentionCleanup } from "./privacy.ts";

function first<T>(rows: T[]): T {
  const row = rows[0];
  assert.ok(row, "expected a row");
  return row;
}

let t: Awaited<ReturnType<typeof createTestDb>>;
before(async () => {
  t = await createTestDb();
});
after(async () => {
  await t?.close();
});

async function mkUser(code: string, phone: string, role: "MEMBER" | "RM" = "MEMBER") {
  const u = first(await t.db
    .insert(s.users)
    .values({ memberCode: code, phoneE164: phone, email: `${code}@x.test`, role, passwordHash: "h", phoneVerifiedAt: new Date() })
    .returning());
  await t.db.insert(s.profiles).values({
    userId: u.id, createdFor: "self", gender: "groom", firstName: code, lastName: "Tester", dob: "1992-05-05",
    communitySlug: "agarwal", citySlug: "delhi", ownGotra: "Kashyap", birthPlace: "Delhi", birthLat: 28.6, birthLng: 77.2,
    employerName: "ACME", bioShort: "hello",
  });
  return u;
}

test("erasure removes all personal data atomically and keeps legally retained billing rows", async () => {
  const a = await mkUser("JSA1", "+919800000001");
  const b = await mkUser("JSB1", "+919800000002");

  await t.db.insert(s.partnerPreferences).values({ userId: a.id, preferredGender: "bride" });
  await t.db.insert(s.mediaBlobs).values([
    { mediaKey: "k-orig", mimeType: "image/jpeg", dataBase64: "AAAA" },
    { mediaKey: "k-wm", mimeType: "image/jpeg", dataBase64: "BBBB" },
    { mediaKey: "k-other", mimeType: "image/jpeg", dataBase64: "CCCC" },
  ]);
  await t.db.insert(s.profileMedia).values([
    { userId: a.id, mediaType: "PHOTO", storageKeyOriginal: "k-orig", storageKeyWatermarked: "k-wm" },
    { userId: b.id, mediaType: "PHOTO", storageKeyOriginal: "k-other" },
  ]);
  await t.db.insert(s.profilePrompts).values({ userId: a.id, slot: 1, promptQuestion: "q", promptAnswer: "a" });
  await t.db.insert(s.interests).values({ senderId: a.id, receiverId: b.id, message: "hi" });
  await t.db.insert(s.shortlists).values([{ userId: a.id, targetId: b.id }, { userId: b.id, targetId: a.id }]);
  await t.db.insert(s.swipes).values({ actorId: b.id, targetId: a.id, action: "RIGHT_LIKE" });
  const th = first(await t.db.insert(s.chatThreads).values({ userAId: a.id, userBId: b.id }).returning());
  await t.db.insert(s.chatMessages).values({ threadId: th.id, senderId: a.id, body: "secret" });
  await t.db.insert(s.userBlocks).values({ blockerId: b.id, blockedId: a.id });
  await t.db.insert(s.notifications).values({ userId: a.id, kind: "x", title: "t", body: "b" });
  await t.db.insert(s.pushTokens).values({ userId: a.id, expoPushToken: "ExponentPushToken[a]" });
  await t.db.insert(s.sessions).values({ userId: a.id, tokenHash: "th-a", expiresAt: new Date(Date.now() + 1e7) });
  await t.db.insert(s.otpVerifications).values({ target: a.phoneE164, purpose: "LOGIN", otpHash: "x", expiresAt: new Date(Date.now() + 1e5) });
  await t.db.insert(s.crmLeads).values({ source: "web", mobile: a.phoneE164, name: "Lead A" });
  await t.db.insert(s.consultationBookings).values({
    bookingRef: "JS-1", slotDate: "2030-01-01", slotTime: "10:00", channel: "call", topic: "kundli",
    name: "A Name", mobile: a.phoneE164, email: a.email, notes: "private", userId: a.id,
  });
  await t.db.insert(s.razorpayOrders).values({ userId: a.id, planCode: "GOLD", billingCycle: "ANNUAL", razorpayOrderId: "order_1", amountPaise: 100, status: "PAID" });
  await t.db.insert(s.dpdpConsents).values({ userId: a.id, consentType: "TERMS", policyVersion: "1" });

  const res = await eraseMemberAccount(t.db, a.id);
  assert.deepEqual(res, { ok: true, mediaDeleted: 2 });

  const count = async (tbl: any, col: any, id: string) => (await t.db.select().from(tbl).where(eq(col, id))).length;
  assert.equal(await count(s.profileMedia, s.profileMedia.userId, a.id), 0);
  assert.equal((await t.db.select().from(s.mediaBlobs)).map((m) => m.mediaKey).join(), "k-other", "only the member's blobs are deleted");
  assert.equal(await count(s.profilePrompts, s.profilePrompts.userId, a.id), 0);
  assert.equal(await count(s.interests, s.interests.senderId, a.id), 0);
  assert.equal(await count(s.shortlists, s.shortlists.targetId, a.id), 0, "others' shortlist entries pointing at the member are removed");
  assert.equal(await count(s.swipes, s.swipes.targetId, a.id), 0);
  assert.equal((await t.db.select().from(s.chatMessages)).length, 0);
  assert.equal(await count(s.userBlocks, s.userBlocks.blockedId, a.id), 0);
  assert.equal(await count(s.notifications, s.notifications.userId, a.id), 0);
  assert.equal(await count(s.pushTokens, s.pushTokens.userId, a.id), 0);
  assert.equal(await count(s.sessions, s.sessions.userId, a.id), 0);
  assert.equal((await t.db.select().from(s.otpVerifications)).length, 0);
  assert.equal((await t.db.select().from(s.crmLeads)).length, 0);

  const u = first(await t.db.select().from(s.users).where(eq(s.users.id, a.id)));
  assert.equal(u.accountStatus, "DELETION_PENDING");
  assert.ok(u.phoneE164.startsWith("del-"));
  assert.equal(u.email, null);
  assert.equal(u.passwordHash, null);
  const p = first(await t.db.select().from(s.profiles).where(eq(s.profiles.userId, a.id)));
  assert.equal(p.firstName, "Deleted");
  assert.equal(p.ownGotra, null);
  assert.equal(p.birthPlace, null);
  assert.equal(p.birthLat, null);
  assert.equal(p.employerName, null);
  assert.equal(p.bioShort, null);
  assert.equal(p.isPaused, true);

  const cb = first(await t.db.select().from(s.consultationBookings));
  assert.equal(cb.name, "Deleted");
  assert.equal(cb.notes, null);
  assert.equal(cb.status, "CANCELLED", "future slot is freed");

  assert.equal((await t.db.select().from(s.razorpayOrders)).length, 1, "payment records are retained");
  assert.equal((await t.db.select().from(s.dpdpConsents)).length, 1, "consent evidence is retained");
  const audit = await t.db.select().from(s.auditLogs).where(eq(s.auditLogs.action, "DPDP_SELF_ERASURE"));
  assert.equal(audit.length, 1);

  // counter-party untouched
  const pb = first(await t.db.select().from(s.profiles).where(eq(s.profiles.userId, b.id)));
  assert.equal(pb.firstName, "JSB1");

  // repeating is a no-op, never an error
  assert.deepEqual(await eraseMemberAccount(t.db, a.id), { ok: false, reason: "already_erased" });
  assert.deepEqual(await eraseMemberAccount(t.db, "00000000-0000-0000-0000-000000000000"), { ok: false, reason: "not_found" });
});

test("staff accounts can never be erased through the member workflow", async () => {
  const staff = await mkUser("JSRM1", "+919800000009", "RM");
  assert.deepEqual(await eraseMemberAccount(t.db, staff.id), { ok: false, reason: "not_a_member" });
});

test("erasure is all-or-nothing: a failure mid-way leaves the account fully intact", async () => {
  const c = await mkUser("JSC1", "+919800000003");
  await t.db.insert(s.profilePrompts).values({ userId: c.id, slot: 1, promptQuestion: "q", promptAnswer: "a" });
  // Force a failure at the very end of the transaction (audit insert) with an invalid enum-like overflow value.
  const broken = new Proxy(t.db, {
    get(target, prop, recv) {
      if (prop === "transaction") {
        return (fn: (tx: any) => Promise<unknown>) =>
          target.transaction(async (tx) =>
            fn(
              new Proxy(tx, {
                get(txt, p2, r2) {
                  if (p2 === "insert") return () => ({ values: () => Promise.reject(new Error("boom")) });
                  const v = Reflect.get(txt, p2, r2);
                  return typeof v === "function" ? v.bind(txt) : v;
                },
              })
            )
          );
      }
      const v = Reflect.get(target, prop, recv);
      return typeof v === "function" ? v.bind(target) : v;
    },
  }) as typeof t.db;
  await assert.rejects(eraseMemberAccount(broken, c.id), /boom/);
  const u = first(await t.db.select().from(s.users).where(eq(s.users.id, c.id)));
  assert.equal(u.accountStatus, "ACTIVE");
  assert.equal(u.phoneE164, "+919800000003");
  assert.equal((await t.db.select().from(s.profilePrompts).where(eq(s.profilePrompts.userId, c.id))).length, 1, "rolled back");
  const p = first(await t.db.select().from(s.profiles).where(eq(s.profiles.userId, c.id)));
  assert.equal(p.firstName, "JSC1");
});

test("data export contains the member's data, no secrets and no other member's personal data", async () => {
  const d = await mkUser("JSD1", "+919800000004");
  const e = await mkUser("JSE1", "+919800000005");
  await t.db.insert(s.interests).values({ senderId: e.id, receiverId: d.id, message: "e-private-note" });
  await t.db.insert(s.interests).values({ senderId: d.id, receiverId: e.id, message: "d-note" });
  const th = first(await t.db.insert(s.chatThreads).values({ userAId: d.id, userBId: e.id }).returning());
  await t.db.insert(s.chatMessages).values([
    { threadId: th.id, senderId: d.id, body: "from d" },
    { threadId: th.id, senderId: e.id, body: "from e" },
  ]);
  const out = await buildMemberDataExport(t.db, d.id);
  assert.ok(out);
  const json = JSON.stringify(out);
  assert.ok(json.includes("JSD1"));
  assert.ok(json.includes("from d"));
  assert.ok(!json.includes("from e"), "counterparty messages are excluded");
  assert.ok(!json.includes("e-private-note"), "counterparty interest messages are excluded");
  assert.ok(!json.includes("JSE1"), "no counterparty names");
  assert.ok(!json.includes("passwordHash") && !json.includes('"h"'), "no password hash");
  assert.equal(await buildMemberDataExport(t.db, "00000000-0000-0000-0000-000000000000"), null);
});

test("retention cleanup removes only stale technical rows and is idempotent", async () => {
  const u = await mkUser("JSF1", "+919800000006");
  const now = new Date();
  const old = new Date(now.getTime() - 40 * 864e5);
  const soon = new Date(now.getTime() + 36e5);
  await t.db.insert(s.otpVerifications).values([
    { target: "x1", purpose: "LOGIN", otpHash: "h", expiresAt: old },
    { target: "x2", purpose: "LOGIN", otpHash: "h", expiresAt: soon },
  ]);
  await t.db.insert(s.sessions).values([
    { userId: u.id, tokenHash: "s-old", expiresAt: old },
    { userId: u.id, tokenHash: "s-live", expiresAt: soon },
    { userId: u.id, tokenHash: "s-rev", expiresAt: soon, revokedAt: old },
  ]);
  await t.db.insert(s.webhookEvents).values([{ eventId: "e-old", receivedAt: new Date(now.getTime() - 100 * 864e5) }, { eventId: "e-new" }]);
  await t.db.insert(s.razorpayOrders).values({ userId: u.id, planCode: "GOLD", billingCycle: "ANNUAL", razorpayOrderId: "order_old", amountPaise: 1, createdAt: old });
  const r1 = await runRetentionCleanup(t.db, now);
  assert.equal(r1.otpDeleted, 1);
  assert.equal(r1.sessionsDeleted, 2);
  assert.equal(r1.webhookEventsDeleted, 1);
  const live = await t.db.select().from(s.sessions).where(eq(s.sessions.userId, u.id));
  assert.deepEqual(live.map((x) => x.tokenHash), ["s-live"]);
  const order = first(await t.db.select().from(s.razorpayOrders).where(eq(s.razorpayOrders.razorpayOrderId, "order_old")));
  assert.equal(order.status, "CREATED", "payment orders are never expired by cleanup (late payments must still fulfil)");
  const r2 = await runRetentionCleanup(t.db, now);
  assert.deepEqual([r2.otpDeleted, r2.sessionsDeleted, r2.webhookEventsDeleted], [0, 0, 0]);
});
