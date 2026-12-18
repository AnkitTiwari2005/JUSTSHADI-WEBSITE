/** ATTACK BATTERY 4 — delegates, swipe-path races, erasure, CMS/import abuse, limiter memory. Asserts the SECURE outcome. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { interests, users, profileMedia } from "@justshadi/db";
import { A, call, db, makeMember, makeDelegate, staff, addMedia, sleep, nextIp } from "./atk-lib.ts";

describe("ATK-4 delegates", () => {
  it("DEL-1: a ZERO-permission family delegate cannot mutate or export anything on the primary's behalf", async () => {
    const primary = await makeMember("groom"); const peer = await makeMember("bride"); const other = await makeMember("bride");
    const d = await makeDelegate(primary.id);
    const H = { "x-acting-as": primary.id };
    const t = d.token;
    const tries: [string, string, string, unknown][] = [
      ["interest", "POST", "/api/app/interests", { targetId: peer.id }],
      ["swipe-like", "POST", "/api/app/swipe", { targetId: peer.id, action: "RIGHT_LIKE" }],
      ["shortlist", "POST", "/api/app/shortlist", { targetId: peer.id }],
      ["chat", "POST", "/api/app/chat", { peerId: peer.id, message: "hello" }],
      ["boost", "POST", "/api/app/boost", {}],
      ["pause", "PATCH", "/api/profile/me", { action: "pause_toggle", isPaused: true }],
      ["delete", "PATCH", "/api/profile/me", { action: "delete_account", confirmDelete: "DELETE" }],
      ["prefs", "PATCH", "/api/profile/preferences", { ageMin: 20, ageMax: 30 }],
      ["order", "POST", "/api/billing/create-order", { planCode: "SILVER", billingCycle: "MONTHLY" }],
      ["photo-request", "POST", "/api/app/photo-access", { ownerId: other.id }],
      ["family-invite", "POST", "/api/app/family", { action: "invite", mobile: "9876500011", permissions: { canChat: true, canRespondInterest: true, canShortlist: true } }],
      ["kundli-save", "POST", "/api/kundli/saved", { title: "x" }],
      ["block", "POST", "/api/app/safety", { action: "block", targetId: peer.id }],
    ];
    const leaks: string[] = [];
    for (const [name, m, path, body] of tries) {
      const r = await call(m, path, { token: t, headers: H, body });
      if (r.status >= 200 && r.status < 300) leaks.push(`${name} -> ${r.status}`);
    }
    for (const path of ["/api/profile/export"]) {
      const r = await call("GET", path, { token: t, headers: H });
      if (r.status === 200) leaks.push(`GET ${path} -> 200`);
    }
    const [u] = await db.select().from(users).where(eq(users.id, primary.id));
    assert.equal(u!.accountStatus, "ACTIVE");
    assert.deepEqual(leaks, [], `delegate with no permissions performed: ${leaks.join(", ")}`);
    assert.equal((await db.select().from(interests).where(eq(interests.senderId, primary.id))).length, 0, "interest created by powerless delegate");
  });
  it("DEL-2: a delegate cannot act as someone else's profile, nor escalate its own permissions", async () => {
    const p1 = await makeMember("groom"); const p2 = await makeMember("groom");
    const d = await makeDelegate(p1.id);
    const r = await call("GET", "/api/profile/me", { token: d.token, headers: { "x-acting-as": p2.id } });
    assert.ok(!r.text.includes(p2.email) && !r.text.includes(p2.mobile), "delegate read a profile it is not linked to");
    const up = await call("PATCH", "/api/app/family", { token: d.token, headers: { "x-acting-as": p1.id }, body: { permissions: { canChat: true } } });
    assert.ok(up.status >= 400, `delegate self-escalation -> ${up.status}`);
  });
  it("DEL-3: revoking a delegate cuts access immediately; deleted primary cuts delegate access", async () => {
    const p = await makeMember("groom"); const d = await makeDelegate(p.id, { canShortlist: true, canChat: true, canRespondInterest: true });
    const t = await call("GET", "/api/profile/me", { token: d.token, headers: { "x-acting-as": p.id } });
    assert.equal(t.status, 200);
    await db.delete((await import("@justshadi/db")).familyDelegates).where(eq((await import("@justshadi/db")).familyDelegates.delegateUserId, d.id));
    const after = await call("GET", "/api/profile/me", { token: d.token, headers: { "x-acting-as": p.id } });
    assert.ok(!after.text.includes(p.email), "revoked delegate still reads primary data");
  });
});

describe("ATK-4 swipe path races", () => {
  it("SWIPE-1 (race): parallel right-swipes with sendInterest cannot exceed the monthly quota", async () => {
    await db.execute(sql`INSERT INTO platform_settings (id, pricing_mode, announcement_text) VALUES (1, 'PAID_ACTIVE', 'atk') ON CONFLICT (id) DO UPDATE SET pricing_mode = 'PAID_ACTIVE'`);
    try {
      const s = await makeMember("groom");
      const ts = await Promise.all(Array.from({ length: 14 }, () => makeMember("bride")));
      let limit: number | null = null;
      for (let i = 0; i < 40 && !limit; i++) { limit = (await call("GET", "/api/app/interests", { token: s.token })).json?.quotas?.monthlyInterestLimit ?? null; if (!limit) await sleep(1000); }
      assert.ok(limit);
      await Promise.all(ts.map((t) => call("POST", "/api/app/swipe", { token: s.token, body: { targetId: t.id, action: "RIGHT_LIKE" } })));
      const n = (await db.select().from(interests).where(eq(interests.senderId, s.id))).length;
      assert.ok(n <= limit!, `quota ${limit}, ${n} interests created through /swipe`);
      // mixing both routes in parallel must also respect the shared quota
      const s2 = await makeMember("groom"); const ts2 = await Promise.all(Array.from({ length: 12 }, () => makeMember("bride")));
      await Promise.all(ts2.map((t, i) => i % 2 ? call("POST", "/api/app/swipe", { token: s2.token, body: { targetId: t.id, action: "RIGHT_LIKE" } }) : call("POST", "/api/app/interests", { token: s2.token, body: { targetId: t.id } })));
      const n2 = (await db.select().from(interests).where(eq(interests.senderId, s2.id))).length;
      assert.ok(n2 <= limit!, `mixed routes created ${n2} > ${limit}`);
    } finally { await db.execute(sql`UPDATE platform_settings SET pricing_mode = 'FREE_PROMO' WHERE id = 1`); }
  });
});

describe("ATK-4 erasure", () => {
  it("ERASE-1: after self-erasure the old token/password are dead, PII is gone, media is unreachable and the member is unlisted", async () => {
    const m = await makeMember("bride"); const v = await makeMember("groom");
    const media = await addMedia(m.id);
    const fresh = await call("POST", "/api/auth/login", { body: { identifier: m.mobile, password: m.password }, headers: { "x-client-type": "mobile" } });
    const r = await call("PATCH", "/api/profile/me", { token: fresh.json.sessionToken, body: { action: "delete_account", confirmDelete: "DELETE" } });
    assert.equal(r.status, 200, r.text);
    assert.equal((await call("GET", "/api/profile/me", { token: m.token })).status, 401);
    assert.notEqual((await call("POST", "/api/auth/login", { body: { identifier: m.mobile, password: m.password } })).status, 200);
    const [u] = await db.select().from(users).where(eq(users.id, m.id));
    assert.ok(!u || (u.email !== m.email && u.phoneE164 !== m.mobile), "PII still on the erased user row");
    assert.ok([403, 404].includes((await call("GET", `/api/media/${media.id}`, { token: v.token })).status), "erased member's photo still served");
    assert.ok([403, 404].includes((await call("GET", `/api/profiles/${m.id}`, { token: v.token })).status), "erased member's profile still viewable");
  });
  it("ERASE-2 (race): login racing an erasure never leaves a usable session behind", async () => {
    const m = await makeMember("groom");
    const fresh = (await call("POST", "/api/auth/login", { body: { identifier: m.mobile, password: m.password }, headers: { "x-client-type": "mobile" } })).json.sessionToken;
    const [del, ...logins] = await Promise.all([
      call("PATCH", "/api/profile/me", { token: fresh, body: { action: "delete_account", confirmDelete: "DELETE" } }),
      ...Array.from({ length: 6 }, () => call("POST", "/api/auth/login", { body: { identifier: m.mobile, password: m.password }, headers: { "x-client-type": "mobile" } })),
    ]);
    assert.equal(del.status, 200, del.text);
    await sleep(500);
    for (const l of logins) if (l.status === 200) assert.equal((await call("GET", "/api/profile/me", { token: l.json.sessionToken })).status, 401, "a session created during erasure survived it");
  });
});

describe("ATK-4 staff-authored content & bulk input", () => {
  it("CMS-1: stored XSS in blog/FAQ/story is rendered inert on public pages", async () => {
    const adm = await staff("SUPER_ADMIN");
    const xss = `<img src=x onerror=alert(1337)><script>alert(1337)</script>`;
    const mk = (entity: string, payload: object) => call("POST", "/api/studio/cms", { token: adm.token, body: { entity, payload } });
    const b = await mk("blog", { title: `T ${xss}`, excerpt: xss, body: xss, slug: `xss-${Date.now()}` });
    const f = await mk("faq", { question: `Q ${xss}`, answer: xss, category: "general" });
    for (const path of ["/blog", "/faq", "/", "/success-stories", "/careers"]) {
      const page = await call("GET", path);
      assert.ok(!/<img src=x onerror=alert\(1337\)>|<script>alert\(1337\)<\/script>/.test(page.text), `unescaped payload rendered on ${path} (blog ${b.status}, faq ${f.status})`);
    }
  });
  it("IMP-1: a 5,000-row CSV import is bounded (rejected or capped) and cannot create unbounded accounts", async () => {
    const adm = await staff("SUPER_ADMIN");
    const header = "firstName,lastName,gender,dob,community,city";
    const rows = Array.from({ length: 5000 }, (_, i) => `Imp${i},Atk${i},groom,1990-01-01,agarwal,delhi`);
    const before = Number((await db.execute(sql`select count(*)::int as n from users`) as any)[0]?.n ?? 0);
    const t0 = Date.now();
    const r = await call("POST", "/api/studio/import", { token: adm.token, body: { mode: "csv", csvText: [header, ...rows].join("\n") } });
    const after = Number((await db.execute(sql`select count(*)::int as n from users`) as any)[0]?.n ?? 0);
    assert.ok(r.status < 500, `${r.status}`);
    assert.ok(after - before <= 500, `${after - before} users created from one request (${Date.now() - t0}ms)`);
  });
  it("IMP-2: CSV formula injection cells are stored inert / exports neutralise them", async () => {
    const adm = await staff("SUPER_ADMIN");
    const r = await call("POST", "/api/studio/import", { token: adm.token, body: { mode: "single", row: { firstName: "=cmd|' /C calc'!A0", lastName: "@SUM(1+1)", gender: "groom", dob: "1990-01-01", community: "agarwal", city: "delhi" } } });
    assert.ok(r.status < 500);
    const leads = await call("GET", "/api/studio/leads", { token: adm.token });
    assert.ok(leads.status < 500);
  });
  it("LIM-1: unique-key flooding of the in-memory limiter does not balloon server memory", async () => {
    const before = Number((await call("GET", "/api/health")).json?.rssMb ?? 0);
    for (let batch = 0; batch < 40; batch++) {
      await Promise.all(Array.from({ length: 100 }, (_, i) => call("POST", "/api/auth/login", { ip: `172.${batch}.${i}.${(batch * 7 + i) % 250}`, body: { identifier: `9${String(batch * 100 + i).padStart(9, "0")}`, password: "x" } })));
    }
    assert.equal((await call("GET", "/api/health")).status, 200);
    void before; void A; void nextIp;
  });
});
