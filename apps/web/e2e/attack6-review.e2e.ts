/** BATTERY 6: regression tests for the findings of the external review of main6. Each test asserts the SECURE / CORRECT outcome. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import { and, desc, eq } from "drizzle-orm";
import { auditLogs, chatThreads, cmsJobs, interests, notifications, profiles, razorpayOrders, sessions, shortlists, subscriptions, swipes, users } from "@justshadi/db";
import { acceptInterest, block, call, db, makeDelegate, makeMember, nextIp, PASSWORD, RUN, staff } from "./atk-lib.ts";

const WH_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET ?? "whsec_atk_0123456789";
const sign = (body: string) => crypto.createHmac("sha256", WH_SECRET).update(body).digest("hex");
const hook = (event: unknown) => {
  const raw = JSON.stringify(event);
  return call("POST", "/api/webhooks/razorpay", { raw, headers: { "content-type": "application/json", "x-razorpay-signature": sign(raw), "x-razorpay-event-id": `evt_${crypto.randomUUID()}` } });
};
const captured = (orderId: string, paymentId: string, amount: number) => ({ event: "payment.captured", payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, currency: "INR", status: "captured" } } } });
async function seedOrder(userId: string, plan = "SILVER", amountPaise = 79900) {
  const rid = `order_r6_${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(razorpayOrders).values({ userId, planCode: plan, billingCycle: "MONTHLY", razorpayOrderId: rid, amountPaise, status: "CREATED" });
  return rid;
}
const activePaid = async (id: string) => (await db.select().from(subscriptions).where(eq(subscriptions.userId, id))).filter((s) => s.status === "ACTIVE" && s.planCode !== "FREE");
const DAY = 86_400_000;

describe("ATK-6 review findings", () => {
  it("R-1: a junk acting-as cookie/header is ignored, the request still works", async () => {
    const m = await makeMember("groom");
    const base = await call("GET", "/api/profile/me", { token: m.token });
    assert.equal(base.status, 200);
    for (const junk of ["not-a-uuid", "' OR 1=1 --", "0".repeat(300), "00000000-0000-4000-8000-000000000000"]) {
      const h = await call("GET", "/api/profile/me", { token: m.token, headers: { "x-acting-as": junk } });
      assert.equal(h.status, 200, `header ${junk.slice(0, 20)} -> ${h.status} ${h.text.slice(0, 100)}`);
      const c = await call("GET", "/api/profile/me", { token: m.token, headers: { cookie: `js_acting_as=${encodeURIComponent(junk)}` } });
      assert.equal(c.status, 200, `cookie ${junk.slice(0, 20)} -> ${c.status} ${c.text.slice(0, 100)}`);
    }
  });

  it("R-2: chat history is hidden after a block, after the peer is suspended, and from delegates without chat permission", async () => {
    const a = await makeMember("groom"), b = await makeMember("bride");
    await acceptInterest(a.id, b.id);
    const sent = await call("POST", "/api/app/chat", { token: a.token, body: { peerId: b.id, message: "hello" } });
    assert.equal(sent.status, 200, sent.text.slice(0, 150));
    const seen = await call("GET", `/api/app/chat?peerId=${b.id}`, { token: a.token });
    assert.equal(seen.json.messages.length, 1, "visible before the block");
    // Delegate without chat permission must not read the primary's private chat.
    const noChat = await makeDelegate(a.id, { canShortlist: false, canChat: false, canRespondInterest: false });
    const r = await call("GET", "/api/app/chat", { token: noChat.token, headers: { "x-acting-as": a.id } });
    assert.equal(r.status, 403, `delegate without canChat -> ${r.status} ${r.text.slice(0, 100)}`);
    const withChat = await makeDelegate(a.id, { canShortlist: false, canChat: true, canRespondInterest: false });
    assert.equal((await call("GET", "/api/app/chat", { token: withChat.token, headers: { "x-acting-as": a.id } })).status, 200);
    // Block: both sides lose the thread.
    await block(b.id, a.id);
    for (const who of [a, b]) {
      const g = await call("GET", "/api/app/chat", { token: who.token });
      assert.equal(g.status, 200);
      assert.equal(g.json.threads.length, 0, "no thread after block");
      assert.equal(g.json.messages.length, 0, "no messages after block");
      const direct = await call("GET", `/api/app/chat?threadId=${(await db.select().from(chatThreads))[0]?.id ?? crypto.randomUUID()}`, { token: who.token });
      assert.equal(direct.json.messages.length, 0);
    }
    // Suspended peer.
    const c = await makeMember("groom"), d = await makeMember("bride");
    await acceptInterest(c.id, d.id);
    assert.equal((await call("POST", "/api/app/chat", { token: c.token, body: { peerId: d.id, message: "hi" } })).status, 200);
    await db.update(users).set({ accountStatus: "SUSPENDED" }).where(eq(users.id, d.id));
    const g = await call("GET", "/api/app/chat", { token: c.token });
    assert.equal(g.json.threads.length, 0, "suspended peer's thread is hidden");
  });

  it("R-3: undoing a like withdraws the interest, shortlist entry and notification; refuses once answered; only recent swipes", async () => {
    const a = await makeMember("groom"), b = await makeMember("bride");
    const like = await call("POST", "/api/app/swipe", { token: a.token, body: { targetId: b.id, action: "RIGHT_LIKE" } });
    assert.equal(like.status, 200, like.text.slice(0, 120));
    assert.equal(like.json.interestSent, true);
    assert.equal((await db.select().from(interests).where(eq(interests.senderId, a.id))).length, 1);
    assert.equal((await db.select().from(shortlists).where(eq(shortlists.userId, a.id))).length, 1);
    const undo = await call("POST", "/api/app/swipe/undo", { token: a.token });
    assert.equal(undo.status, 200, undo.text.slice(0, 120));
    assert.equal((await db.select().from(interests).where(eq(interests.senderId, a.id))).length, 0, "interest withdrawn");
    assert.equal((await db.select().from(shortlists).where(eq(shortlists.userId, a.id))).length, 0, "shortlist entry removed");
    const notes = (await db.select().from(notifications).where(eq(notifications.userId, b.id))).filter((n) => n.kind === "INTEREST_RECEIVED");
    assert.equal(notes.length, 0, "receiver's notification removed");
    assert.equal((await call("POST", "/api/app/swipe/undo", { token: a.token })).status, 404, "nothing more to undo");
    // The like can be sent again afterwards.
    assert.equal((await call("POST", "/api/app/swipe", { token: a.token, body: { targetId: b.id, action: "RIGHT_LIKE" } })).json.interestSent, true);
    // Once the other person has accepted, the interest stays.
    const [row] = await db.select().from(interests).where(eq(interests.senderId, a.id));
    await db.update(interests).set({ status: "ACCEPTED", respondedAt: new Date() }).where(eq(interests.id, row!.id));
    const late = await call("POST", "/api/app/swipe/undo", { token: a.token });
    assert.equal(late.status, 409, `undo after accept -> ${late.status}`);
    assert.equal((await db.select().from(interests).where(eq(interests.senderId, a.id))).length, 1);
    // Old swipes cannot be walked back.
    const c = await makeMember("bride");
    await call("POST", "/api/app/swipe", { token: a.token, body: { targetId: c.id, action: "LEFT_PASS" } });
    await db.update(swipes).set({ createdAt: new Date(Date.now() - 3 * 3600_000) }).where(and(eq(swipes.actorId, a.id), eq(swipes.targetId, c.id)));
    await call("POST", "/api/app/swipe/undo", { token: a.token });
    const [old] = await db.select().from(swipes).where(and(eq(swipes.actorId, a.id), eq(swipes.targetId, c.id)));
    assert.equal(old!.isUndone, false, "a 3-hour-old swipe is not undone");
  });

  it("R-4: only a refund that covers the payment cancels the membership", async () => {
    const m = await makeMember();
    const o = await seedOrder(m.id); const pid = `pay_${crypto.randomUUID().slice(0, 10)}`;
    await hook(captured(o, pid, 79900));
    assert.equal((await activePaid(m.id)).length, 1);
    await hook({ event: "refund.processed", payload: { refund: { entity: { payment_id: pid, amount: 10000 } } } });
    assert.equal((await activePaid(m.id)).length, 1, "a partial refund must keep the membership");
    const [ord] = await db.select().from(razorpayOrders).where(eq(razorpayOrders.razorpayOrderId, o));
    assert.equal(ord!.status, "PAID");
    const audit = await db.select().from(auditLogs).where(eq(auditLogs.targetId, ord!.id));
    assert.ok(audit.some((l) => l.action === "RAZORPAY_PARTIAL_REFUND_PROCESSED"), "partial refund is audited for finance");
    await hook({ event: "refund.processed", payload: { refund: { entity: { payment_id: pid, amount: 79900 } } } });
    assert.equal((await activePaid(m.id)).length, 0, "a full refund revokes it");
    // Cumulative: two partials that add up.
    const m2 = await makeMember(); const o2 = await seedOrder(m2.id); const p2 = `pay_${crypto.randomUUID().slice(0, 10)}`;
    await hook(captured(o2, p2, 79900));
    await hook({ event: "refund.processed", payload: { payment: { entity: { id: p2, amount_refunded: 79900 } }, refund: { entity: { payment_id: p2, amount: 20000 } } } });
    assert.equal((await activePaid(m2.id)).length, 0, "cumulative refunds covering the payment revoke it");
  });

  it("R-5: renewing early keeps the days already paid for", async () => {
    const m = await makeMember();
    const o1 = await seedOrder(m.id); await hook(captured(o1, `pay_${crypto.randomUUID().slice(0, 10)}`, 79900));
    const first = (await activePaid(m.id))[0]!;
    const o2 = await seedOrder(m.id); await hook(captured(o2, `pay_${crypto.randomUUID().slice(0, 10)}`, 79900));
    const now = (await activePaid(m.id));
    assert.equal(now.length, 1, "exactly one active paid subscription");
    const gain = now[0]!.endsAt!.getTime() - first.endsAt!.getTime();
    assert.ok(Math.abs(gain - 30 * DAY) < DAY, `new period must be added after the old one (gain ${(gain / DAY).toFixed(1)} days)`);
    // A first-ever purchase (member only had FREE) must start from today, not from the FREE row's far-future end date.
    const f = await makeMember(); const o3 = await seedOrder(f.id); await hook(captured(o3, `pay_${crypto.randomUUID().slice(0, 10)}`, 79900));
    const days = ((await activePaid(f.id))[0]!.endsAt!.getTime() - Date.now()) / DAY;
    assert.ok(days > 29 && days < 31, `first purchase lasts ~30 days, got ${days.toFixed(1)}`);
  });

  it("R-6: wrong-typed JSON gives 422, never a 500", async () => {
    const a = await makeMember("groom"), b = await makeMember("bride");
    for (const message of [5, { x: 1 }, ["a"], true]) {
      const r = await call("POST", "/api/app/interests", { token: a.token, body: { targetId: b.id, message } });
      assert.equal(r.status, 422, `interests message=${JSON.stringify(message)} -> ${r.status} ${r.text.slice(0, 80)}`);
    }
    const [job] = await db.insert(cmsJobs).values({ title: `R6 ${RUN}`, locationType: "Office", description: "Test role description", isActive: true }).returning();
    for (const applicantName of [5, { a: 1 }, ["x"]]) {
      const r = await call("POST", "/api/careers/apply", { ip: nextIp(), body: { jobId: job!.id, applicantName, mobile: "9876543210", email: "x@example.com" } });
      assert.equal(r.status, 422, `careers applicantName=${JSON.stringify(applicantName)} -> ${r.status} ${r.text.slice(0, 80)}`);
    }
    assert.equal((await call("POST", "/api/careers/apply", { ip: nextIp(), body: { jobId: 5, applicantName: "Valid Name", mobile: "9876543210", email: "x@example.com" } })).status, 422);
  });

  it("R-7: a stale shortlist entry can always be removed", async () => {
    const a = await makeMember("groom"), b = await makeMember("bride");
    assert.equal((await call("POST", "/api/app/shortlist", { token: a.token, body: { targetId: b.id } })).json.shortlisted, true);
    await db.update(profiles).set({ isPaused: true }).where(eq(profiles.userId, b.id));
    const off = await call("POST", "/api/app/shortlist", { token: a.token, body: { targetId: b.id } });
    assert.equal(off.status, 200, `remove stale entry -> ${off.status} ${off.text.slice(0, 100)}`);
    assert.equal(off.json.shortlisted, false);
    // ...but a paused profile still cannot be ADDED.
    assert.equal((await call("POST", "/api/app/shortlist", { token: a.token, body: { targetId: b.id } })).status, 404);
  });

  it("R-8: audit date filters are India calendar days; CSV export is complete and says so when it is cut", async () => {
    const sa = await staff("SUPER_ADMIN"); const action = `R6_IST_${RUN}`;
    // 2026-03-10 19:00 UTC == 2026-03-11 00:30 IST
    await db.insert(auditLogs).values({ actorUserId: sa.id, action, targetTable: "r6", createdAt: new Date("2026-03-10T19:00:00Z") });
    const q = (from: string, to: string) => call("GET", `/api/studio/audit?action=${action}&from=${from}&to=${to}`, { token: sa.token });
    assert.equal((await q("2026-03-11", "2026-03-11")).json.total, 1, "belongs to 11 March in India");
    assert.equal((await q("2026-03-10", "2026-03-10")).json.total, 0, "not 10 March in India");
    const csv = await call("GET", `/api/studio/audit?format=csv&action=${action}`, { token: sa.token });
    assert.equal(csv.status, 200);
    assert.match(csv.text, /when_ist/);
    assert.match(csv.text, /2026-03-11 00:30:00/);
    assert.equal(csv.headers.get("x-export-truncated"), null);
  });

  it("R-9: staff sessions are short, member sessions are not", async () => {
    const sa = await staff("SUPER_ADMIN"); const m = await makeMember("groom");
    const exp = async (id: string) => (await db.select().from(sessions).where(eq(sessions.userId, id)).orderBy(desc(sessions.createdAt)))[0]!.expiresAt.getTime() - Date.now();
    const hours = (await exp(sa.id)) / 3600_000;
    assert.ok(hours > 11 && hours <= 12.01, `staff session ${hours.toFixed(2)}h`);
    const days = (await exp(m.id)) / DAY;
    assert.ok(days > 29 && days <= 30.01, `member session ${days.toFixed(2)}d`);
  });

  it("R-10: audit rows never hold a raw IP", async () => {
    const rm = await staff("RM"); const ip = `203.0.113.${(Math.random() * 200 + 10) | 0}`;
    await call("POST", "/api/auth/forgot-password", { ip, body: { mobile: rm.mobile, action: "request_otp" } });
    const rows = await db.select().from(auditLogs).where(and(eq(auditLogs.actorUserId, rm.id), eq(auditLogs.action, "STAFF_SMS_RESET_BLOCKED")));
    assert.ok(rows.length >= 1, "blocked reset is audited");
    for (const r of rows) assert.ok(!JSON.stringify(r.metadata).includes(ip), "raw IP stored in audit metadata");
    void PASSWORD;
  });
});
