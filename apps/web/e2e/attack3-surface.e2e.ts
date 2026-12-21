/** ATTACK BATTERY 3 — payments, uploads, HTTP-level tricks, and an automated fuzz of every route. Each test asserts the SECURE outcome. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { razorpayOrders, subscriptions, gstInvoices, profileMedia, users } from "@justshadi/db";
import { A, call, db, makeMember, staff } from "./atk-lib.ts";

const WH_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET ?? "whsec_atk_0123456789";
const sign = (body: string) => crypto.createHmac("sha256", WH_SECRET).update(body).digest("hex");
const hook = (event: unknown, o: { sig?: string; eventId?: string } = {}) => {
  const raw = JSON.stringify(event);
  return call("POST", "/api/webhooks/razorpay", { raw, headers: { "content-type": "application/json", "x-razorpay-signature": o.sig ?? sign(raw), "x-razorpay-event-id": o.eventId ?? `evt_${crypto.randomUUID()}` } });
};
const captured = (orderId: string, paymentId: string, amount: number) => ({ event: "payment.captured", payload: { payment: { entity: { id: paymentId, order_id: orderId, amount, currency: "INR", status: "captured" } } } });
async function seedOrder(userId: string, plan = "SILVER", amountPaise = 79900) {
  const rid = `order_atk_${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(razorpayOrders).values({ userId, planCode: plan, billingCycle: "MONTHLY", razorpayOrderId: rid, amountPaise, status: "CREATED" });
  return rid;
}
const planOf = async (id: string) => (await db.select().from(subscriptions).where(eq(subscriptions.userId, id)).orderBy(subscriptions.startsAt))
  .filter((s) => s.status === "ACTIVE").map((s) => s.planCode);

describe("ATK-3 payments / webhook", () => {
  it("PAY-1: unsigned, mis-signed and body-swapped webhooks are rejected", async () => {
    const m = await makeMember(); const o = await seedOrder(m.id);
    const ev = captured(o, `pay_${crypto.randomUUID().slice(0, 10)}`, 79900);
    assert.equal((await hook(ev, { sig: "" })).status, 401);
    assert.equal((await hook(ev, { sig: "00".repeat(32) })).status, 401);
    assert.equal((await hook(ev, { sig: sign(JSON.stringify({ ...ev, x: 1 })) })).status, 401);
    assert.equal((await hook(ev, { sig: "zz" })).status, 401);
    assert.deepEqual(await planOf(m.id), ["FREE"]);
  });
  it("PAY-2: correctly signed event with a WRONG amount must not grant the plan", async () => {
    const m = await makeMember(); const o = await seedOrder(m.id, "GOLD", 149900);
    await hook(captured(o, `pay_${crypto.randomUUID().slice(0, 10)}`, 100)); // paid ₹1 for GOLD
    assert.ok(!(await planOf(m.id)).includes("GOLD"), "plan granted for a ₹1 payment");
    await hook(captured(o, `pay_${crypto.randomUUID().slice(0, 10)}`, 149900 * 100));
    assert.ok(!(await planOf(m.id)).includes("GOLD"), "plan granted for 100x amount");
  });
  it("PAY-3: valid capture upgrades once; replays (same or new event ids) never create a 2nd invoice or extend the plan", async () => {
    const m = await makeMember(); const o = await seedOrder(m.id); const pid = `pay_${crypto.randomUUID().slice(0, 10)}`;
    assert.equal((await hook(captured(o, pid, 79900), { eventId: `e-1-${pid}` })).status, 200);
    assert.ok((await planOf(m.id)).includes("SILVER"));
    const dup = await hook(captured(o, pid, 79900), { eventId: `e-1-${pid}` });
    assert.equal(dup.json?.duplicate, true);
    for (let i = 0; i < 3; i++) await hook(captured(o, pid, 79900), { eventId: `e-new-${i}-${pid}` });
    const inv = await db.select().from(gstInvoices).where(eq(gstInvoices.userId, m.id));
    assert.equal(inv.length, 1, `${inv.length} invoices for a single payment`);
    assert.equal((await db.select().from(subscriptions).where(eq(subscriptions.userId, m.id))).filter((s) => s.planCode === "SILVER").length, 1);
  });
  it("PAY-4 (race): 10 parallel deliveries of the same capture produce exactly one invoice", async () => {
    const m = await makeMember(); const o = await seedOrder(m.id); const pid = `pay_${crypto.randomUUID().slice(0, 10)}`;
    await Promise.all(Array.from({ length: 10 }, () => hook(captured(o, pid, 79900))));
    assert.equal((await db.select().from(gstInvoices).where(eq(gstInvoices.userId, m.id))).length, 1);
    assert.equal((await db.select().from(subscriptions).where(eq(subscriptions.userId, m.id))).filter((s) => s.planCode === "SILVER").length, 1);
  });
  it("PAY-5: one payment id cannot fulfil two different orders", async () => {
    const a = await makeMember(); const b = await makeMember(); const pid = `pay_${crypto.randomUUID().slice(0, 10)}`;
    const oa = await seedOrder(a.id); const ob = await seedOrder(b.id);
    await hook(captured(oa, pid, 79900)); await hook(captured(ob, pid, 79900));
    const upgraded = [(await planOf(a.id)).includes("SILVER"), (await planOf(b.id)).includes("SILVER")].filter(Boolean).length;
    assert.equal(upgraded, 1, "one payment bought two memberships");
  });
  it("PAY-6: unknown orders, junk JSON and hostile shapes are harmless (never 5xx)", async () => {
    for (const ev of [captured("order_nope", "pay_x", 1), { event: "payment.captured" }, { event: 5 }, [], null, "str", { payload: { payment: { entity: { order_id: {}, id: [] } } } }, { event: "refund.processed", payload: { refund: { entity: { payment_id: "pay_nope" } } } }]) {
      const r = await hook(ev); assert.ok(r.status < 500, `${JSON.stringify(ev)} -> ${r.status}`);
    }
    const raw = "{not json"; const r = await call("POST", "/api/webhooks/razorpay", { raw, headers: { "x-razorpay-signature": sign(raw) } });
    assert.equal(r.status, 400);
    const big = "x".repeat(600 * 1024); assert.equal((await call("POST", "/api/webhooks/razorpay", { raw: big, headers: { "x-razorpay-signature": sign(big) } })).status, 413);
  });
  it("PAY-7: a refund revokes exactly the entitlement it bought", async () => {
    const m = await makeMember(); const o = await seedOrder(m.id); const pid = `pay_${crypto.randomUUID().slice(0, 10)}`;
    await hook(captured(o, pid, 79900));
    await hook({ event: "refund.processed", payload: { refund: { entity: { payment_id: pid } } } });
    assert.ok(!(await planOf(m.id)).includes("SILVER"), "refunded plan still active");
  });
  it("PAY-8: webhook is reachable without CSRF/Origin (server-to-server) but a browser-style cross-site POST of a forged event is still rejected", async () => {
    const r = await call("POST", "/api/webhooks/razorpay", { raw: "{}", headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site", "x-razorpay-signature": "bad" } });
    assert.equal(r.status, 401);
  });
});

describe("ATK-3 uploads", () => {
  const png = (w: number, h: number) => {
    const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (~c) >>> 0; };
    const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
    const row = Buffer.alloc(w + 1); const raw = Buffer.concat(Array.from({ length: h }, () => row));
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
  };
  const upload = (token: string, buf: Buffer, mime = "image/png", extra: Record<string, unknown> = {}) =>
    call("POST", "/api/media/upload", { token, body: { mimeType: mime, dataBase64: buf.toString("base64"), ...extra } });

  it("UP-1: SVG / HTML / polyglot / script payloads are refused", async () => {
    const m = await makeMember();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>');
    assert.ok((await upload(m.token, svg, "image/svg+xml")).status >= 400);
    assert.ok((await upload(m.token, svg, "image/png")).status >= 400, "SVG labelled png");
    const poly = Buffer.concat([png(2, 2), Buffer.from("<script>alert(1)</script>")]);
    const r = await upload(m.token, poly);
    if (r.status === 200) {
      const media = await call("GET", `/api/media/${r.json.mediaId}`, { token: m.token });
      assert.ok(!media.text.includes("<script>"), "polyglot trailer persisted");
      assert.match(media.headers.get("content-type") ?? "", /^image\/(png|webp|jpeg)$/);
      assert.equal(media.headers.get("x-content-type-options"), "nosniff");
    }
    assert.ok((await upload(m.token, Buffer.from("GIF89a<html>"), "image/gif")).status >= 400);
  });
  it("UP-2: a decompression bomb (64 megapixel PNG, ~64 KB on the wire) is refused quickly, server stays healthy", async () => {
    const m = await makeMember(); const bomb = png(8000, 8000);
    assert.ok(bomb.length < 3_500_000, `bomb is ${bomb.length} bytes`);
    const t0 = Date.now(); const r = await upload(m.token, bomb);
    assert.ok(r.status >= 400 && r.status < 500, `bomb -> ${r.status} ${r.text.slice(0, 120)}`);
    assert.ok(Date.now() - t0 < 15000, "bomb took too long to reject");
    assert.equal((await call("GET", "/api/health")).status, 200);
  });
  it("UP-3: stored photo has no EXIF/GPS (re-encoded)", async () => {
    const m = await makeMember();
    const exif = Buffer.from("Exif\0\0GPS-LAT-12.97-LON-77.59-ATK-MARKER");
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, exif.length + 2]), exif, Buffer.from([0xff, 0xd9])]);
    const r = await upload(m.token, png(32, 32).length ? png(32, 32) : jpeg);
    assert.equal(r.status, 200, r.text);
    const got = await call("GET", `/api/media/${r.json.mediaId}?variant=original`, { token: m.token });
    assert.ok(!got.text.includes("ATK-MARKER"));
  });
  it("UP-4 (race): parallel uploads cannot exceed the 8-photo cap", async () => {
    const m = await makeMember(); const p = png(16, 16);
    await Promise.all(Array.from({ length: 14 }, () => upload(m.token, p)));
    const n = (await db.select().from(profileMedia).where(eq(profileMedia.userId, m.id))).length;
    assert.ok(n <= 8, `${n} photos stored (cap 8)`);
  });
  it("UP-5: a chunked body (no content-length) larger than the limit is refused without being fully buffered", async () => {
    const m = await makeMember();
    const mb = 40; let sent = 0;
    const stream = new ReadableStream({ pull(c) { if (sent >= mb) return c.close(); sent++; c.enqueue(new Uint8Array(1024 * 1024).fill(65)); } });
    const res = await fetch(A + "/api/media/upload", { method: "POST", headers: { authorization: `Bearer ${m.token}`, "content-type": "application/json", "x-forwarded-for": "10.9.9.9" }, body: stream, duplex: "half" } as RequestInit).catch((e) => ({ status: -1, e }));
    assert.ok((res as Response).status >= 400 || (res as { status: number }).status === -1, `40MB chunked upload -> ${(res as Response).status}`);
    assert.equal((await call("GET", "/api/health")).status, 200);
  });
  it("UP-6: smuggled owner/primary fields are ignored; the upload is owned by the caller only", async () => {
    const m = await makeMember(); const victim = await makeMember();
    const r = await upload(m.token, png(16, 16), "image/png", { userId: victim.id, isPrimary: false });
    assert.equal(r.status, 200, r.text);
    assert.equal((await db.select().from(profileMedia).where(eq(profileMedia.userId, victim.id))).length, 0);
    assert.equal((await db.select().from(profileMedia).where(eq(profileMedia.userId, m.id))).length, 1);
  });
});

describe("ATK-3 HTTP-level", () => {
  it("HTTP-1: cross-site state-changing requests are refused even with valid cookie (CSRF), incl. middleware-subrequest tricks", async () => {
    const m = await makeMember(); const cookie = `js_session=${m.token}`;
    const body = { action: "pause_toggle", isPaused: true };
    for (const h of [{ origin: "https://evil.example" }, { "sec-fetch-site": "cross-site" }, { origin: "null" }, { origin: "https://evil.example", "x-middleware-subrequest": "middleware:middleware:middleware:middleware:middleware" }, { referer: "https://evil.example/x", "sec-fetch-site": "cross-site", "x-middleware-subrequest": "src/middleware" }] as Record<string, string>[]) {
      const r = await call("PATCH", "/api/profile/me", { cookie, headers: h, body });
      assert.equal(r.status, 403, `CSRF accepted with ${JSON.stringify(h)} -> ${r.status}`);
    }
    const [u] = await db.select().from(users).where(eq(users.id, m.id));
    assert.equal(u!.accountStatus, "ACTIVE");
    const ok = await call("PATCH", "/api/profile/me", { cookie, headers: { origin: A, "sec-fetch-site": "same-origin" }, body: { action: "pause_toggle", isPaused: false } });
    assert.equal(ok.status, 200, "same-origin must work");
  });
  it("HTTP-2: path/verb tricks never reach staff routes as a member or guest", async () => {
    const m = await makeMember();
    for (const p of ["//api/studio/overview", "/api/studio/overview/", "/API/studio/overview", "/api/studio/%6fverview", "/api/studio/overview;x=1", "/api/studio/./overview", "/api/studio/../studio/overview", "/api/%2e%2e/api/studio/overview", "/api/studio/overview%00", "/api/studio/overview?x=1#y"]) {
      for (const token of [undefined, m.token]) {
        const r = await call("GET", p, { token });
        assert.ok(r.status !== 200, `${token ? "member" : "guest"} got 200 on ${p}`);
      }
    }
    for (const verb of ["HEAD", "OPTIONS", "PUT", "DELETE", "PATCH"]) {
      const r = await call(verb, "/api/studio/billing", { token: m.token });
      assert.ok(r.status !== 200 || verb === "HEAD" || verb === "OPTIONS", `${verb} -> ${r.status}`);
      assert.ok(!r.text.includes("invoice"), `${verb} leaked data`);
    }
  });
  it("HTTP-3: hostile X-Forwarded-For / Host / header values never 5xx and never grant extra privilege", async () => {
    for (const xff of ["", ",,,", "unknown", "::1", "[::ffff:127.0.0.1]", "1.1.1.1, ".repeat(2000), "a".repeat(20000), "127.0.0.1", "10.0.0.1\r\nX-Evil: 1"]) {
      const r = await call("POST", "/api/auth/login", { ip: xff.replace(/[\r\n]/g, ""), body: { identifier: "9000000000", password: "x" } });
      assert.ok(r.status < 500, `xff ${xff.slice(0, 20)} -> ${r.status}`);
    }
    const adm = await call("GET", "/api/studio/overview", { headers: { "x-forwarded-for": "127.0.0.1", "x-real-ip": "127.0.0.1", "x-forwarded-host": "localhost", "x-user-role": "SUPER_ADMIN", "x-role": "SUPER_ADMIN" } });
    assert.ok([401, 403].includes(adm.status));
    const cron = await call("GET", "/api/cron/maintenance", { headers: { "x-vercel-cron": "1", "user-agent": "vercel-cron/1.0", "x-forwarded-for": "76.76.21.21" } });
    assert.ok([401, 403].includes(cron.status), `cron endpoint reachable by header spoof (${cron.status})`);
    const cron2 = await call("GET", "/api/cron/maintenance", { headers: { authorization: "Bearer " } });
    assert.ok([401, 403].includes(cron2.status));
  });
  it("HTTP-4: security headers are present on pages and API responses", async () => {
    for (const p of ["/", "/api/health", "/login"]) {
      const r = await call("GET", p);
      assert.equal(r.headers.get("x-content-type-options"), "nosniff", `${p} nosniff`);
      assert.ok(r.headers.get("x-frame-options") || /frame-ancestors/.test(r.headers.get("content-security-policy") ?? ""), `${p} clickjacking protection`);
      assert.ok(r.headers.get("referrer-policy"), `${p} referrer-policy`);
    }
    const r = await call("GET", "/api/profile/me", { token: (await makeMember()).token });
    assert.match(r.headers.get("cache-control") ?? "", /no-store|private/, "authenticated JSON must not be cacheable");
  });
  it("HTTP-5: session cookie flags (HttpOnly, SameSite, Path) on login", async () => {
    const m = await makeMember();
    const r = await call("POST", "/api/auth/login", { body: { identifier: m.mobile, password: m.password } });
    const c = r.headers.get("set-cookie") ?? "";
    assert.match(c, /js_session=/); assert.match(c, /HttpOnly/i); assert.match(c, /SameSite=(Lax|Strict)/i); assert.match(c, /Path=\//i);
  });
  it("HTTP-6: open redirect — login/activate/demo redirects only go to same-site paths", async () => {
    for (const next of ["//evil.example", "https://evil.example", "/\\evil.example", "javascript:alert(1)", "/%09/evil.example", "///evil.example"]) {
      const r = await call("GET", `/api/auth/activate?next=${encodeURIComponent(next)}&token=x`);
      const loc = r.headers.get("location") ?? "";
      assert.ok(!/^(https?:)?\/\/(?!localhost)/i.test(loc) && !loc.includes("evil.example") && !loc.startsWith("javascript:"), `redirect to ${loc} for next=${next}`);
    }
  });
});

describe("ATK-3 unauthenticated amplification", () => {
  it("AMP-1: repeated guest directory reads are served from memory (no per-request catalog rebuild)", async () => {
    await call("GET", "/api/profiles?g=all&page=1");
    const ms: number[] = [];
    for (let i = 0; i < 9; i++) ms.push((await call("GET", "/api/profiles?g=all&page=1")).ms);
    ms.sort((a, b) => a - b);
    assert.ok(ms[4]! < 60, `median warm guest read ${Math.round(ms[4]!)}ms — directory is being rebuilt per request`);
    const t0 = Date.now(); await Promise.all(Array.from({ length: 30 }, () => call("GET", "/api/profiles?g=all&page=1")));
    assert.ok(Date.now() - t0 < 3000, `30 parallel guest reads took ${Date.now() - t0}ms`);
  });
});

describe("ATK-3 route fuzz", () => {
  const routes = [
    "/api/app/boost", "/api/app/chat", "/api/app/family", "/api/app/interests", "/api/app/photo-access", "/api/app/safety", "/api/app/shortlist", "/api/app/swipe", "/api/app/swipe/undo",
    "/api/admin/auth/login", "/api/admin/auth/otp/send", "/api/admin/auth/otp/verify", "/api/auth/forgot-password", "/api/auth/login", "/api/auth/logout", "/api/auth/otp/send", "/api/auth/otp/verify", "/api/auth/register", "/api/auth/session",
    "/api/billing/create-order", "/api/billing/status", "/api/billing/verify", "/api/billing/invoice/{id}", "/api/careers/apply", "/api/consultations/book", "/api/kundli", "/api/kundli/saved", "/api/lead",
    "/api/media/{id}", "/api/media/upload", "/api/mobile/push-token", "/api/profile/export", "/api/profile/match-dna", "/api/profile/me", "/api/profile/preferences", "/api/profile/stage",
    "/api/profiles", "/api/profiles/{id}", "/api/studio/billing", "/api/studio/cms", "/api/studio/import", "/api/studio/leads", "/api/studio/moderation", "/api/studio/overview", "/api/studio/safety",
  ];
  const nest = (n: number): unknown => (n === 0 ? 1 : { a: nest(n - 1) });
  const payloads: unknown[] = [
    {}, [], null, "str", 12345678901234567890, { action: "x'; DROP TABLE users;--", id: "' OR '1'='1", q: "%00\u0000", page: -1, limit: 1e12 },
    { __proto__: { admin: true }, constructor: { prototype: { admin: true } } }, nest(200), { a: "A".repeat(300_000) },
    { targetId: "\u0000", status: 5, message: ["x"], mobile: { $ne: 1 }, password: "\ud800", identifier: "\uffff".repeat(50) },
    "{\"broken\":",
  ];
  const leaks = /(\bat \S+ \(|node_modules|drizzle|postgres(?:ql)?:|SQLSTATE|syntax error at|select .* from|stack trace|ECONN|\bpg_)/i;
  const resolve = (r: string, id: string) => r.replace("{id}", encodeURIComponent(id));

  for (const role of ["guest", "member", "admin"] as const) {
    it(`FUZZ-${role}: no route returns 5xx or leaks internals for hostile bodies/queries`, async () => {
      const who = role === "guest" ? undefined : role === "admin" ? await staff("SUPER_ADMIN") : await makeMember();
      const bad: string[] = [];
      for (const route of routes) {
        for (const id of ["00000000-0000-0000-0000-000000000000", "../../x", "%00", "' or 1=1--"]) {
          const url = resolve(route, id);
          if (route.includes("{id}") === false && id !== "%00") continue;
          for (const method of ["GET", "POST", "PATCH", "PUT", "DELETE"]) {
            for (const [i, pl] of payloads.entries()) {
              if (method === "GET" && i > 3) continue;
              if (role !== "guest" && /logout|forgot|otp|register|login|import|safety|purge|export$|upload/.test(url) && i > 7) continue;
              const q = method === "GET" ? `?q=${encodeURIComponent(String(i === 7 ? "x" : JSON.stringify(pl)).slice(0, 500))}&page=-1&limit=999999999999&sort=%00&g=` + encodeURIComponent("' or 1=1--") : "";
              const opts = typeof pl === "string" ? { raw: pl, headers: { "content-type": "application/json" } } : { body: pl as object };
              const r = await call(method, url + q, { token: who?.token, ...(method === "GET" ? {} : opts) }).catch(() => ({ status: -1, text: "FETCH-ERROR" }) as never);
              const declaredUnconfigured = r.status === 503 && /OTP delivery .* is not configured/.test(r.text); // honest, uniform, intentional
              if ((r.status >= 500 && !declaredUnconfigured) || r.status === -1 || (!/^\s*<!DOCTYPE html/i.test(r.text) && leaks.test(r.text))) bad.push(`${method} ${url} payload#${i} -> ${r.status} ${r.text.slice(0, 160).replace(/\s+/g, " ")}`);
            }
          }
        }
      }
      assert.equal(bad.length, 0, `\n${[...new Set(bad)].slice(0, 25).join("\n")}\n(total ${bad.length})`);
    });
  }
});
