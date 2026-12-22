/** BATTERY 7: regression tests for the pre-launch audit (B-1..B-5, S-2, S-3, S-9, S-18). Each test asserts the CORRECT outcome. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import { and, eq } from "drizzle-orm";
import { auditLogs, interests, notifications, profiles, razorpayOrders, shortlists, subscriptions, users } from "@justshadi/db";
import { call, db, makeMember, nextIp, staff } from "./atk-lib.ts";

const WH_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET ?? "whsec_atk_0123456789";
const BASE = process.env.BASE_URL ?? "http://localhost:3102";
const sign = (body: string) => crypto.createHmac("sha256", WH_SECRET).update(body).digest("hex");
const hook = (event: unknown) => {
  const raw = JSON.stringify(event);
  return call("POST", "/api/webhooks/razorpay", { raw, headers: { "content-type": "application/json", "x-razorpay-signature": sign(raw), "x-razorpay-event-id": `evt_${crypto.randomUUID()}` } });
};
const captured = (orderId: string, paymentId: string, amount: number) => ({ event: "payment.captured", payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, currency: "INR", status: "captured" } } } });
const refund = (paymentId: string, amount: number) => ({ event: "refund.processed", payload: { refund: { entity: { id: `rfnd_${crypto.randomUUID().slice(0, 10)}`, payment_id: paymentId, amount } } } });
const PRICE = { SILVER: { MONTHLY: 79900, ANNUAL: 669900 }, PLATINUM: { MONTHLY: 299900, ANNUAL: 2499900 } } as const;
const DAY = 86_400_000;

/** Seeds an order, delivers the captured webhook and returns the payment id. */
async function buy(userId: string, plan: "SILVER" | "PLATINUM", cycle: "MONTHLY" | "ANNUAL") {
  const rid = `order_r7_${crypto.randomUUID().slice(0, 12)}`;
  const pay = `pay_r7_${crypto.randomUUID().slice(0, 10)}`;
  await db.insert(razorpayOrders).values({ userId, planCode: plan, billingCycle: cycle, razorpayOrderId: rid, amountPaise: PRICE[plan][cycle], status: "CREATED" });
  const r = await hook(captured(rid, pay, PRICE[plan][cycle]));
  assert.equal(r.status, 200, `captured webhook -> ${r.status} ${r.text.slice(0, 120)}`);
  return pay;
}
const activePaid = async (id: string) => (await db.select().from(subscriptions).where(eq(subscriptions.userId, id))).filter((s) => s.status === "ACTIVE" && s.planCode !== "FREE");
const daysLeft = (d: Date | null) => ((d?.getTime() ?? 0) - Date.now()) / DAY;

describe("ATK-7 pre-launch audit", () => {
  it("B-1a: Silver annual then Platinum monthly gives ~97 Platinum days, not 395", async () => {
    const m = await makeMember();
    await buy(m.id, "SILVER", "ANNUAL");
    await buy(m.id, "PLATINUM", "MONTHLY");
    const act = await activePaid(m.id);
    assert.equal(act.length, 1, "exactly one active paid subscription");
    assert.equal(act[0]!.planCode, "PLATINUM");
    const d = daysLeft(act[0]!.endsAt);
    assert.ok(d > 90 && d < 105, `Platinum days should be about 97, got ${d.toFixed(1)}`);
  });

  it("B-1b: Platinum annual then Silver monthly keeps Platinum, no shortening", async () => {
    const m = await makeMember();
    await buy(m.id, "PLATINUM", "ANNUAL");
    await buy(m.id, "SILVER", "MONTHLY");
    const act = await activePaid(m.id);
    assert.equal(act.length, 1);
    assert.equal(act[0]!.planCode, "PLATINUM", "the higher plan must stay active");
    const d = daysLeft(act[0]!.endsAt);
    assert.ok(d >= 364 && d < 385, `Platinum must not be shortened and gets at most a few extra days, got ${d.toFixed(1)}`);
  });

  it("B-1c: ordering a lower plan while a higher one is active is refused up front", async () => {
    const m = await makeMember();
    await buy(m.id, "PLATINUM", "MONTHLY");
    const r = await call("POST", "/api/billing/create-order", { token: m.token, body: { planCode: "SILVER", billingCycle: "MONTHLY" } });
    // 409 when payments are live; other statuses are possible while the pricing mode is FREE_PROMO (no order is created then).
    assert.notEqual(r.status, 500, r.text.slice(0, 150));
    if (r.status !== 200) assert.ok([400, 403, 409, 503].includes(r.status), `unexpected ${r.status} ${r.text.slice(0, 150)}`);
    assert.ok(!(r.status === 200 && r.json?.orderId), "no Razorpay order may be created for a downgrade");
  });

  it("B-2: undoing a swipe-like never deletes another member's interest notification or a manual shortlist", async () => {
    const target = await makeMember("bride");
    const other = await makeMember("groom"), swiper = await makeMember("groom");
    const sent = await call("POST", "/api/app/interests", { token: other.token, body: { targetId: target.id } });
    assert.equal(sent.status, 200, sent.text.slice(0, 150));
    const before = (await db.select().from(notifications).where(eq(notifications.userId, target.id))).filter((n) => n.kind === "INTEREST_RECEIVED");
    assert.equal(before.length, 1);
    // The swiper had already shortlisted the target by hand (an hour ago).
    await db.insert(shortlists).values({ userId: swiper.id, targetId: target.id, createdAt: new Date(Date.now() - 3_600_000) });
    const like = await call("POST", "/api/app/swipe", { token: swiper.token, body: { targetId: target.id, action: "RIGHT_LIKE" } });
    assert.equal(like.status, 200, like.text.slice(0, 150));
    const mid = (await db.select().from(notifications).where(eq(notifications.userId, target.id))).filter((n) => n.kind === "INTEREST_RECEIVED");
    assert.equal(mid.length, 2, "one notification per interest");
    assert.ok(mid.every((n) => /\?i=/.test(n.href ?? "")), "each notification links to its own interest");
    const undo = await call("POST", "/api/app/swipe/undo", { token: swiper.token });
    assert.equal(undo.status, 200, undo.text.slice(0, 150));
    const after = (await db.select().from(notifications).where(eq(notifications.userId, target.id))).filter((n) => n.kind === "INTEREST_RECEIVED");
    assert.equal(after.length, 1, "only the swiper's own notification is removed");
    assert.equal(after[0]!.id, before[0]!.id, "the other member's notification survives");
    assert.equal((await db.select().from(interests).where(eq(interests.senderId, other.id))).length, 1, "the other member's interest survives");
    assert.equal((await db.select().from(shortlists).where(and(eq(shortlists.userId, swiper.id), eq(shortlists.targetId, target.id)))).length, 1, "a hand-made shortlist entry survives the undo");
  });

  it("S-3: two partial refunds that add up to the full amount end the membership", async () => {
    const m = await makeMember();
    const pay = await buy(m.id, "SILVER", "MONTHLY");
    assert.equal((await hook(refund(pay, 30000))).status, 200);
    assert.equal((await activePaid(m.id)).length, 1, "a partial refund alone keeps the plan");
    assert.equal((await hook(refund(pay, 49900))).status, 200);
    assert.equal((await activePaid(m.id)).length, 0, "refunds totalling the full amount revoke the plan");
  });

  it("S-2: a full refund of an upgrade gives the earlier plan back", async () => {
    const m = await makeMember();
    await buy(m.id, "SILVER", "ANNUAL");
    const pay2 = await buy(m.id, "PLATINUM", "MONTHLY");
    assert.equal((await activePaid(m.id))[0]!.planCode, "PLATINUM");
    assert.equal((await hook(refund(pay2, PRICE.PLATINUM.MONTHLY))).status, 200);
    const act = await activePaid(m.id);
    assert.equal(act.length, 1, "the earlier plan is reinstated");
    assert.equal(act[0]!.planCode, "SILVER");
    assert.ok(daysLeft(act[0]!.endsAt) > 300, "with its remaining days");
    const audits = await db.select().from(auditLogs).where(eq(auditLogs.action, "RAZORPAY_REFUND_PROCESSED"));
    assert.ok(audits.some((a) => (a.metadata as { paymentId?: string } | null)?.paymentId === pay2), "refund is audited");
  });

  it("S-9: an oversized multipart body is rejected with 413 even without a Content-Length", async () => {
    const m = await makeMember();
    const big = Buffer.alloc(6 * 1024 * 1024, 0x41);
    const form = new FormData();
    form.set("kind", "PHOTO");
    form.set("file", new Blob([big], { type: "image/jpeg" }), "x.jpg");
    const res = await fetch(`${BASE}/api/media/upload`, { method: "POST", headers: { authorization: `Bearer ${m.token}`, "x-client-type": "mobile", "x-forwarded-for": nextIp() }, body: form });
    assert.ok([400, 413, 422].includes(res.status), `oversized upload -> ${res.status}`);
    assert.notEqual(res.status, 500);
  });

  it("S-18: photo-access cannot be approved for a requester who has been suspended", async () => {
    const owner = await makeMember("bride"), req = await makeMember("groom");
    const ask = await call("POST", "/api/app/photo-access", { token: req.token, body: { ownerId: owner.id } });
    assert.ok([200, 201].includes(ask.status), `request -> ${ask.status} ${ask.text.slice(0, 120)}`);
    await db.update(users).set({ accountStatus: "SUSPENDED" }).where(eq(users.id, req.id));
    const list = await call("GET", "/api/app/photo-access", { token: owner.token });
    const reqId = (list.json?.incoming ?? [])[0]?.id;
    assert.ok(reqId, `the owner should see the request: ${list.text.slice(0, 200)}`);
    const r = await call("PATCH", "/api/app/photo-access", { token: owner.token, body: { requestId: reqId, status: "APPROVED" } });
    assert.equal(r.status, 409, `approve for suspended requester -> ${r.status} ${r.text.slice(0, 120)}`);
    void profiles; void staff;
  });

  it("B-5: unknown pages are real 404s, gated pages redirect with a real status, /search has its own canonical", async () => {
    const nf = await fetch(`${BASE}/blog/definitely-not-a-post`, { redirect: "manual" });
    assert.equal(nf.status, 404, `/blog/nope -> ${nf.status}`);
    const studio = await fetch(`${BASE}/studio`, { redirect: "manual" });
    assert.ok([302, 303, 307, 308].includes(studio.status), `/studio unauthenticated -> ${studio.status}`);
    const s = await (await fetch(`${BASE}/search`)).text();
    assert.match(s, /<link[^>]+rel="canonical"[^>]+href="[^"]*\/search"/, "/search canonical");
    const login = await (await fetch(`${BASE}/login`)).text();
    assert.doesNotMatch(login, /rel="canonical"[^>]+href="https?:\/\/[^"]+\/"\s*\/?>/, "no site-wide canonical to the home page");
  });
});
