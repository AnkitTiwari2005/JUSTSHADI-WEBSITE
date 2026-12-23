/**
 * BATTERY 8: regression tests for the deep audit, rounds 2 and 3 (A-1..A-4, B-4, B-5, C-1..C-9).
 * Each test asserts the CORRECT outcome. Run against a server started with COMPANY_GSTIN set (see README).
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import { and, count, eq, sql } from "drizzle-orm";
import {
  cmsJobs, consultationBookings, crmLeads, gstInvoices, notifications, platformSettings, profileMedia, profiles,
  razorpayOrders, subscriptions, users,
} from "@justshadi/db";
import { call, db, makeMember, nextIp, staff, PASSWORD, type Member } from "./atk-lib.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3102";
const WH_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET ?? "whsec_atk_0123456789";
const sign = (body: string) => crypto.createHmac("sha256", WH_SECRET).update(body).digest("hex");
const hook = (event: unknown) => {
  const raw = JSON.stringify(event);
  return call("POST", "/api/webhooks/razorpay", { base: BASE, raw, headers: { "content-type": "application/json", "x-razorpay-signature": sign(raw), "x-razorpay-event-id": `evt_${crypto.randomUUID()}` } });
};
const captured = (orderId: string, paymentId: string, amount: number) => ({ event: "payment.captured", payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, currency: "INR", status: "captured" } } } });
const refunded = (paymentId: string, amount: number) => ({ event: "refund.processed", payload: { refund: { entity: { id: `rfnd_${crypto.randomUUID().slice(0, 10)}`, payment_id: paymentId, amount } } } });
const PRICE = { SILVER: { MONTHLY: 79900, ANNUAL: 669900 }, PLATINUM: { MONTHLY: 299900, ANNUAL: 2499900 } } as const;
const DAY = 86_400_000;
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC";

const get = (path: string, token?: string) => call("GET", path, { base: BASE, token });
const post = (path: string, body: unknown, token?: string) => call("POST", path, { base: BASE, body, token });

async function buy(userId: string, plan: "SILVER" | "PLATINUM", cycle: "MONTHLY" | "ANNUAL") {
  const rid = `order_r8_${crypto.randomUUID().slice(0, 12)}`;
  const pay = `pay_r8_${crypto.randomUUID().slice(0, 10)}`;
  await db.insert(razorpayOrders).values({ userId, planCode: plan, billingCycle: cycle, razorpayOrderId: rid, amountPaise: PRICE[plan][cycle], status: "CREATED" });
  const r = await hook(captured(rid, pay, PRICE[plan][cycle]));
  assert.equal(r.status, 200, r.text.slice(0, 200));
  return pay;
}
const activePaid = async (id: string) => (await db.select().from(subscriptions).where(eq(subscriptions.userId, id))).filter((s) => s.status === "ACTIVE" && s.planCode !== "FREE");
const daysLeft = (d: Date | null) => ((d?.getTime() ?? 0) - Date.now()) / DAY;

async function withPaidPricing<T>(fn: () => Promise<T>): Promise<T> {
  const [before] = await db.select({ mode: platformSettings.pricingMode }).from(platformSettings).where(eq(platformSettings.id, 1));
  await db.update(platformSettings).set({ pricingMode: "PAID_ACTIVE" }).where(eq(platformSettings.id, 1));
  try {
    return await fn();
  } finally {
    await db.update(platformSettings).set({ pricingMode: before!.mode }).where(eq(platformSettings.id, 1));
  }
}

const upload = (token: string, extra: Record<string, unknown> = {}) =>
  post("/api/media/upload", { mediaType: "PHOTO", mimeType: "image/png", dataBase64: PNG, ...extra }, token);

/** Every row of every table as text, so nothing can hide in a column the test did not think of. */
async function tablesContaining(needle: string): Promise<string[]> {
  const tables = (await db.execute(sql`select tablename from pg_tables where schemaname = 'public'`)) as unknown as Array<{ tablename: string }>;
  const hits: string[] = [];
  for (const { tablename } of tables) {
    const rows = (await db.execute(sql`select count(*)::int as n from ${sql.identifier(tablename)} t where t::text ilike ${"%" + needle + "%"}`)) as unknown as Array<{ n: number }>;
    if (rows[0]!.n > 0) hits.push(`${tablename}:${rows[0]!.n}`);
  }
  return hits;
}

async function bookSlot(body: Record<string, unknown>, token?: string) {
  const labels = ["10:30 AM", "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM"];
  for (let i = 0; i < 40; i++) {
    const slotDate = new Date(Date.now() + 5.5 * 3_600_000 + (1 + Math.floor(Math.random() * 13)) * DAY).toISOString().slice(0, 10);
    const slotTime = labels[Math.floor(Math.random() * labels.length)];
    const r = await post("/api/consultations/book", { consent: true, topic: "36-Guna Kundli & Ashtakoot", slotDate, slotTime, ...body }, token);
    if (r.status !== 409) return r;
  }
  throw new Error("no free slot found");
}

describe("ATK-8 guest privacy (A-1)", () => {
  const BANNED = ["physicalStatus", "childrenStatus", "maritalStatus", "lastActiveDaysAgo", "weightLabel\":\"[^\"\\\\]", "profileCompletionPct", "raw", "bioShort"];

  it("anonymous pages and the API never carry internal profile fields", async () => {
    for (const path of ["/", "/search", "/matrimony/community/agarwal", "/api/profiles?limit=12"]) {
      const r = await get(path);
      assert.equal(r.status, 200, path);
      assert.match(r.text, /displayName/, `${path} should still list profiles`);
      const body = r.text.replace(/\\"/g, '"');
      for (const key of BANNED) {
        const pattern = key.startsWith("weightLabel") ? new RegExp(`"${key}`) : new RegExp(`"${key}":`);
        assert.doesNotMatch(body, pattern, `${path} leaks ${key.split('"')[0]}`);
      }
    }
  });

  it("guests see a degree tier, never an institution", async () => {
    const r = await get("/api/profiles?limit=12");
    const profilesOut = r.json.profiles as Array<{ educationLabel: string; prompts: unknown[] }>;
    assert.ok(profilesOut.length > 0);
    for (const p of profilesOut) {
      assert.doesNotMatch(p.educationLabel, /·|University|College|Institute|IIT|IIM/i);
      assert.equal(p.prompts.length, 0);
    }
  });

  it("marital-status and disability directories show no member cards to guests", async () => {
    for (const path of ["/matrimony/special/divorcee", "/matrimony/special/widow-widower", "/matrimony/special/differently-abled"]) {
      const r = await get(path);
      assert.equal(r.status, 200, path);
      assert.match(r.text, /Sign in to view/i, path);
      assert.doesNotMatch(r.text, /displayName/, path);
    }
  });

  it("the signed-in list API carries no raw record, bio or income", async () => {
    const m = await makeMember();
    const r = await get("/api/profiles?limit=12", m.token);
    assert.equal(r.status, 200);
    for (const key of ["raw", "bioShort", "annualIncomeLabel"]) assert.doesNotMatch(r.text, new RegExp(`"${key}":`), key);
  });
});

describe("ATK-8 quota and money (A-3, A-4, C-4)", () => {
  it("A-3: a parallel burst cannot read more profiles than the daily limit", async () => {
    await withPaidPricing(async () => {
      const viewer = await makeMember();
      const ids = (await db.execute(sql`select p.user_id as id from profiles p join users u on u.id = p.user_id where u.account_status = 'ACTIVE' and u.role = 'MEMBER' and p.gender = 'bride' and p.onboarding_stage >= 3 limit 120`)) as unknown as Array<{ id: string }>;
      const res = await Promise.all(ids.map(({ id }) => get(`/api/profiles/${id}`, viewer.token)));
      const ok = res.filter((r) => r.status === 200).length;
      const limited = res.filter((r) => r.status === 402).length;
      assert.ok(ok <= 50, `served ${ok} full profiles with a limit of 50`);
      assert.ok(limited > 0, "the limit should have been reached");
      assert.equal(res.filter((r) => r.status >= 500).length, 0);
    });
  });

  it("A-4: Silver annual, Silver monthly, then Platinum monthly is ~105 days, not 135", async () => {
    const m = await makeMember();
    await buy(m.id, "SILVER", "ANNUAL");
    await buy(m.id, "SILVER", "MONTHLY");
    await buy(m.id, "PLATINUM", "MONTHLY");
    const act = await activePaid(m.id);
    assert.equal(act.length, 1);
    const d = daysLeft(act[0]!.endsAt);
    assert.ok(d > 103 && d < 107, `got ${d.toFixed(1)} days`);
  });

  it("A-4: buying a lower monthly plan does not relabel a higher annual one", async () => {
    const m = await makeMember();
    await buy(m.id, "PLATINUM", "ANNUAL");
    await buy(m.id, "SILVER", "MONTHLY");
    const act = await activePaid(m.id);
    assert.equal(act[0]!.planCode, "PLATINUM");
    assert.equal(act[0]!.billingCycle, "ANNUAL");
  });

  it("A-4: a partial refund lowers the value later credited on upgrade", async () => {
    const m = await makeMember();
    const pay = await buy(m.id, "SILVER", "ANNUAL");
    const before = (await activePaid(m.id))[0]!.valueInr!;
    assert.equal(before, 6699);
    assert.equal((await hook(refunded(pay, 300_000))).status, 200);
    assert.equal((await activePaid(m.id))[0]!.valueInr, before - 3000);
  });

  it("C-4: the invoice number fits 16 characters and records the place of supply", async () => {
    const m = await makeMember();
    await db.update(profiles).set({ stateSlug: "delhi" }).where(eq(profiles.userId, m.id));
    await buy(m.id, "SILVER", "MONTHLY");
    const [inv] = await db.select().from(gstInvoices).where(eq(gstInvoices.userId, m.id));
    assert.ok(inv!.invoiceNumber.length <= 16, inv!.invoiceNumber);
    assert.equal(inv!.placeOfSupply, "07", "taken from the profile state (Delhi)");
  });

  it("C-4: a paid consultation token gets its own invoice exactly once, viewable by the desk only", async () => {
    await withPaidPricing(async () => {
      const r = await bookSlot({ name: "Token Buyer", mobile: `98${Date.now().toString().slice(-8)}`, wantsPriorityToken: true, billingState: "29" });
      assert.equal(r.status, 200, r.text.slice(0, 200));
      const [order] = await db.select().from(razorpayOrders).where(eq(razorpayOrders.bookingRef, r.json.bookingRef));
      assert.equal(order!.billingState, "29");
      const pay = `pay_tok_${crypto.randomUUID().slice(0, 10)}`;
      for (let i = 0; i < 2; i++) assert.equal((await hook(captured(order!.razorpayOrderId, pay, order!.amountPaise))).status, 200);
      const invoices = await db.select().from(gstInvoices).where(eq(gstInvoices.bookingRef, r.json.bookingRef));
      assert.equal(invoices.length, 1);
      assert.equal(invoices[0]!.placeOfSupply, "29");
      assert.equal(invoices[0]!.totalInr, Math.round(order!.amountPaise / 100));

      const desk = await staff("SUPER_ADMIN");
      const page = await get(`/api/billing/invoice/${invoices[0]!.id}`, desk.token);
      assert.equal(page.status, 200);
      assert.match(page.text, /consultation priority token/);
      assert.match(page.text, /Token Buyer/);
      const stranger = await makeMember();
      assert.equal((await get(`/api/billing/invoice/${invoices[0]!.id}`, stranger.token)).status >= 400, true);
      assert.equal((await get(`/api/billing/invoice/${invoices[0]!.id}`)).status >= 400, true);
    });
  });
});

describe("ATK-8 erasure, export and notifications (C-1, C-2, C-6, C-9)", () => {
  it("erasure leaves no trace of the member in any table, and keeps strangers' records", async () => {
    const tag = `Zq${crypto.randomBytes(4).toString("hex")}`;
    const m = await makeMember();
    const other = await makeMember("bride");
    const mail = `${tag.toLowerCase()}@example.com`;
    await db.update(users).set({ email: mail }).where(eq(users.id, m.id));
    await db.update(profiles).set({ firstName: `${tag}first`, lastName: `${tag}last` }).where(eq(profiles.userId, m.id));

    let [job] = await db.select().from(cmsJobs).where(eq(cmsJobs.isActive, true)).limit(1);
    if (!job) [job] = await db.insert(cmsJobs).values({ title: "Relationship Manager", locationType: "Delhi", description: "Role" }).returning();
    const applied = await post("/api/careers/apply", { jobId: job!.id, applicantName: `${tag} Applicant`, mobile: m.mobile, email: mail, note: `${tag}note` });
    assert.equal(applied.status, 200, applied.text.slice(0, 200));
    // Booked while signed out, so only the verified phone ties it to the member.
    const booked = await bookSlot({ name: `${tag} Caller`, mobile: m.mobile, notes: `${tag}booknote` });
    assert.equal(booked.status, 200, booked.text.slice(0, 200));
    const sent = await post("/api/app/interests", { targetId: other.id, message: `${tag}message` }, m.token);
    assert.equal(sent.status, 200, sent.text.slice(0, 200));
    await get(`/api/profiles/${other.id}`, m.token);
    assert.ok((await db.select().from(notifications).where(and(eq(notifications.userId, other.id), eq(notifications.actorId, m.id)))).length >= 1);

    // Someone else's enquiry that happens to carry the same email must survive: email is never verified here.
    await db.insert(crmLeads).values({ source: "contact", name: "Unrelated Person", mobile: "9000000001", email: mail, serviceSlug: "general", topic: "x", message: "keepme", status: "NEW" });

    const exported = await get("/api/profile/export", m.token);
    assert.equal(exported.status, 200);
    assert.match(exported.text, new RegExp(`${tag}note`), "job application missing from export");
    assert.match(exported.text, new RegExp(`${tag} Caller`), "enquiry missing from export");
    assert.doesNotMatch(exported.text, /keepme/, "a stranger's enquiry must not be exported");

    const fresh = await call("POST", "/api/auth/login", { base: BASE, headers: { "x-client-type": "mobile" }, body: { identifier: m.mobile, password: PASSWORD } });
    const del = await call("PATCH", "/api/profile/me", { base: BASE, token: fresh.json.sessionToken, body: { action: "delete_account", confirmDelete: "DELETE" } });
    assert.equal(del.status, 200, del.text.slice(0, 200));

    for (const needle of [`${tag}first`, `${tag}last`, `${tag}note`, `${tag}message`, `${tag}booknote`, `${tag} Applicant`, `${tag} Caller`, m.mobile.slice(-10)]) {
      assert.deepEqual(await tablesContaining(needle), [], `"${needle}" survived erasure`);
    }
    const kept = await db.select().from(crmLeads).where(eq(crmLeads.email, mail));
    assert.deepEqual(kept.map((l) => l.message), ["keepme"]);
  });

  it("C-9: an account with an unverified phone cannot erase that number's enquiries", async () => {
    const m = await makeMember("groom", { verified: false });
    const [lead] = await db.insert(crmLeads).values({ source: "contact", name: "Real Owner", mobile: m.mobile, serviceSlug: "general", topic: "x", message: "m", status: "NEW" }).returning();
    const del = await call("PATCH", "/api/profile/me", { base: BASE, token: m.token, body: { action: "delete_account", confirmDelete: "DELETE" } });
    assert.equal(del.status, 200, del.text.slice(0, 200));
    assert.equal((await db.select().from(crmLeads).where(eq(crmLeads.id, lead!.id))).length, 1);
  });

  it("blocking removes each side's notifications about the other", async () => {
    const a = await makeMember(), b = await makeMember("bride");
    assert.equal((await post("/api/app/interests", { targetId: b.id }, a.token)).status, 200);
    const inbox = () => db.select().from(notifications).where(and(eq(notifications.userId, b.id), eq(notifications.actorId, a.id)));
    assert.equal((await inbox()).length, 1);
    assert.equal((await post("/api/app/safety", { action: "block", targetId: a.id }, b.token)).status, 200);
    assert.equal((await inbox()).length, 0);
  });
});

describe("ATK-8 media review and limits (C-3, C-7)", () => {
  it("a member photo is invisible to others until staff approve it, and does not displace the current portrait", async () => {
    const owner = await makeMember("bride"), viewer = await makeMember(), mod = await staff("MODERATOR");
    const review = (mediaId: string) => post("/api/studio/moderation", { action: "approve_media", mediaId }, mod.token);

    const first = await upload(owner.token);
    assert.equal(first.status, 200, first.text.slice(0, 200));
    assert.equal(first.json.approvalStatus ?? "PENDING", "PENDING");
    assert.equal((await get(`/api/media/${first.json.mediaId}`, owner.token)).status, 200);
    assert.equal((await get(`/api/media/${first.json.mediaId}`, viewer.token)).status, 403);
    assert.equal((await review(first.json.mediaId)).status, 200);
    assert.equal((await get(`/api/media/${first.json.mediaId}`, viewer.token)).status, 200);

    const second = await upload(owner.token);
    const primaryShown = async () => ((await get(`/api/profiles/${owner.id}`, viewer.token)).text.includes(first.json.mediaId) ? "first" : "second");
    assert.equal(await primaryShown(), "first");
    assert.equal((await get(`/api/media/${second.json.mediaId}`, viewer.token)).status, 403);
    assert.equal((await review(second.json.mediaId)).status, 200);
    assert.equal(await primaryShown(), "second");
    const rows = await db.select().from(profileMedia).where(eq(profileMedia.userId, owner.id));
    assert.equal(rows.filter((r) => r.isPrimary).length, 1);
  });

  it("C-7: 20 parallel uploads cannot exceed the 8-photo cap", async () => {
    const m = await makeMember();
    const res = await Promise.all(Array.from({ length: 20 }, () => call("POST", "/api/media/upload", { base: BASE, token: m.token, ip: nextIp(), body: { mediaType: "PHOTO", mimeType: "image/png", dataBase64: PNG } })));
    const [{ n }] = (await db.select({ n: count() }).from(profileMedia).where(eq(profileMedia.userId, m.id))) as [{ n: number }];
    assert.ok(n <= 8, `${n} photos stored`);
    assert.equal(res.filter((r) => r.status >= 500).length, 0);
  });
});

describe("ATK-8 password lockout (C-5)", () => {
  async function burst(path: string, m: Member) {
    const res = await Promise.all(Array.from({ length: 60 }, (_, i) => call("POST", path, { base: BASE, ip: nextIp(), body: { identifier: m.mobile, password: `Wrong-${i}-password` } })));
    return { checked: res.filter((r) => r.status === 401).length, errors: res.filter((r) => r.status >= 500).length };
  }

  it("60 parallel member guesses check at most 8 passwords", async () => {
    const m = await makeMember();
    const r = await burst("/api/auth/login", m);
    assert.equal(r.errors, 0);
    assert.ok(r.checked <= 8, `${r.checked} guesses were checked`);
    const locked = await post("/api/auth/login", { identifier: m.mobile, password: PASSWORD });
    assert.equal(locked.status, 429);
  });

  it("60 parallel staff guesses check at most 8 passwords", async () => {
    const s = await staff("RM");
    const r = await burst("/api/admin/auth/login", s);
    assert.equal(r.errors, 0);
    assert.ok(r.checked <= 8, `${r.checked} guesses were checked`);
  });

  it("a correct password after a few mistakes signs in and resets the counter", async () => {
    const m = await makeMember();
    for (let i = 0; i < 7; i++) await post("/api/auth/login", { identifier: m.mobile, password: "Wrong-password-1" });
    assert.equal((await post("/api/auth/login", { identifier: m.mobile, password: PASSWORD })).status, 200);
    const [u] = await db.select().from(users).where(eq(users.id, m.id));
    assert.equal(u!.failedLoginAttempts, 0);
    assert.equal(u!.lockedUntil, null);
  });
});

describe("ATK-8 policy pages, indexing and the Kundli tool (C-8, B-4, B-5)", () => {
  it("publishes the current grievance timelines", async () => {
    for (const path of ["/legal", "/privacy"]) {
      const r = await get(path);
      assert.equal(r.status, 200);
      assert.match(r.text, /24 hours/);
      assert.match(r.text, /2 hours/);
      assert.match(r.text, /7 days/);
      assert.doesNotMatch(r.text, /15–30|72 hours/);
    }
  });

  it("never indexes activation links, and a 404 carries no contradicting robots tag", async () => {
    const activate = (await get(`/activate/${crypto.randomBytes(24).toString("hex")}`)).text;
    assert.match(activate, /<meta name="robots" content="noindex, nofollow"/);
    const missing = await get("/definitely-not-a-page");
    assert.equal(missing.status, 404);
    assert.doesNotMatch(missing.text, /<meta name="robots" content="index/);
    assert.match(missing.text, /noindex/);
  });

  it("caps names and words the year limit clearly", async () => {
    const birth = { mode: "birth", dob: "1993-08-20", time: "14:15", lat: 28.61, lng: 77.2, tzOffsetHours: 5.5 };
    const long = await post("/api/kundli", { groom: { ...birth, name: "A".repeat(81) }, bride: { ...birth, name: "B" } });
    assert.equal(long.status, 422);
    const old = await post("/api/kundli", { groom: { ...birth, dob: "1800-01-01", name: "A" }, bride: { ...birth, name: "B" } });
    assert.equal(old.status, 422);
    assert.match(old.json.error, /between 1900 and 2100/);
  });
});
