/** ATTACK BATTERY 1 — account takeover, OTP abuse, enumeration, session attacks. Every test asserts the SECURE outcome; a failure is a vulnerability. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { users, sessions, otpVerifications } from "@justshadi/db";
import { A, B, PASSWORD, RUN, call, db, makeMember, nextIp, otpFor, mobileOf, loginToken } from "./atk-lib.ts";

const reg = (mobile: string, email: string | null, extra: Record<string, unknown> = {}, ip?: string) =>
  call("POST", "/api/auth/register", {
    ip, headers: { "x-client-type": "mobile" },
    body: { createdFor: "myself", gender: "groom", firstName: "Evil", lastName: "Squatter", dob: "1990-01-01", community: "agarwal", city: "delhi", mobile, ...(email ? { email } : {}), password: PASSWORD, acceptedTermsPrivacy: true, ...extra },
  });

describe("ATK-1 account pre-hijacking (number squatting)", () => {
  it("ATO-1: attacker registers the victim's number first; after the victim verifies by OTP the attacker must have NO access", async () => {
    const victimMobile = mobileOf(`${RUN}91`);
    const sq = await reg(victimMobile, `squat${RUN}@evil.test`);
    assert.equal(sq.status, 200, sq.text);
    const attackerToken = sq.json.sessionToken as string;
    // Victim (never registered) uses "login with OTP" on their own number.
    const { code } = await otpFor(victimMobile, "login");
    assert.ok(code, "preview OTP (dev)");
    const v = await call("POST", "/api/auth/otp/verify", { headers: { "x-client-type": "mobile" }, body: { mobile: victimMobile, code, purpose: "login" } });
    assert.equal(v.status, 200, v.text);
    // The attacker still holds the old session and knows the password:
    const stillIn = await call("GET", "/api/profile/me", { token: attackerToken });
    assert.equal(stillIn.status, 401, "attacker's pre-existing session must be revoked once the real owner proves control of the number");
    const pw = await call("POST", "/api/auth/login", { body: { identifier: victimMobile, password: PASSWORD } });
    assert.notEqual(pw.status, 200, "attacker's password must no longer work after the real owner takes over");
    const em = await call("POST", "/api/auth/login", { body: { identifier: `squat${RUN}@evil.test`, password: PASSWORD } });
    assert.notEqual(em.status, 200, "attacker's email+password must no longer work");
  });
});

describe("ATK-1 OTP abuse", () => {
  it("OTP-1: five wrong guesses burn the challenge — the correct code must then fail", async () => {
    const m = await makeMember();
    const { code } = await otpFor(m.mobile);
    const wrong = code === "123456" ? "654321" : "123456";
    for (let i = 0; i < 5; i++) await call("POST", "/api/auth/otp/verify", { body: { mobile: m.mobile, code: wrong, purpose: "login" } });
    const r = await call("POST", "/api/auth/otp/verify", { body: { mobile: m.mobile, code, purpose: "login" } });
    assert.notEqual(r.status, 200);
  });
  it("OTP-2: 40 parallel guesses cannot exceed the 5-attempt budget (race)", async () => {
    const m = await makeMember();
    const { code } = await otpFor(m.mobile);
    const wrong = code === "111111" ? "222222" : "111111";
    await Promise.all(Array.from({ length: 40 }, () => call("POST", "/api/auth/otp/verify", { body: { mobile: m.mobile, code: wrong, purpose: "login" } })));
    const rows = await db.execute(`select attempts from otp_verifications where target = '${m.mobile}' order by created_at desc limit 1` as any);
    const attempts = (rows as any).rows?.[0]?.attempts ?? (rows as any)[0]?.attempts;
    assert.ok(Number(attempts) <= 5, `attempts=${attempts}`);
    const ok = await call("POST", "/api/auth/otp/verify", { body: { mobile: m.mobile, code, purpose: "login" } });
    assert.notEqual(ok.status, 200);
  });
  it("OTP-3: an OTP for one number/purpose can't be replayed on another number or purpose", async () => {
    const a = await makeMember(); const b = await makeMember();
    const { code } = await otpFor(a.mobile, "login");
    assert.notEqual((await call("POST", "/api/auth/otp/verify", { body: { mobile: b.mobile, code, purpose: "login" } })).status, 200);
    assert.notEqual((await call("POST", "/api/auth/forgot-password", { body: { action: "reset_password", mobile: a.mobile, code, newPassword: "BrandNewPassword99!" } })).status, 200, "login OTP must not reset a password");
  });
  it("OTP-4: multi-instance bypass — hammering two server instances must still respect the per-number OTP cap", async () => {
    const m = await makeMember();
    for (let i = 0; i < 6; i++) {
      for (const base of [A, B]) await call("POST", "/api/auth/otp/send", { base, body: { mobile: m.mobile, purpose: "login" } });
    }
    const rows = await db.select().from(otpVerifications).where(eq(otpVerifications.target, m.mobile));
    // 12 attempts from 12 different IPs across two instances: the shared 10s global cooldown must hold in the DB.
    assert.ok(rows.length <= 4, `${rows.length} OTP challenges (SMS) created in a burst`);
  });
  it("OTP-5 (DoS): an anonymous attacker must not be able to lock the victim out of OTP login for the whole hour", async () => {
    const victim = await makeMember();
    // attacker burns the budget
    for (let i = 0; i < 8; i++) await call("POST", "/api/auth/otp/send", { body: { mobile: victim.mobile, purpose: i % 2 ? "reset" : "login" } });
    await new Promise((r) => setTimeout(r, 31_000)); // past the 30s cooldown, still inside the hour
    const legit = await otpFor(victim.mobile, "login", undefined, nextIp());
    assert.equal(legit.res.status, 200, `victim's legitimate OTP request was refused (${legit.res.status}) — attacker can deny OTP login`);
  });
});

describe("ATK-1 lockout & enumeration", () => {
  it("LOCK-1: anonymous failed-password spam may lock PASSWORD login (accepted brute-force trade-off) but the owner must still get in via OTP", async () => {
    const victim = await makeMember();
    for (let i = 0; i < 9; i++) await call("POST", "/api/auth/login", { body: { identifier: victim.mobile, password: "WrongPassword123!" } });
    const own = await call("POST", "/api/auth/login", { ip: "198.51.100.7", body: { identifier: victim.mobile, password: PASSWORD } });
    assert.equal(own.status, 429, "account lock is expected to engage");
    const { code } = await otpFor(victim.mobile, "login", undefined, "198.51.100.7");
    assert.ok(code, "OTP must still be issuable to the owner while locked");
    const v = await call("POST", "/api/auth/otp/verify", { ip: "198.51.100.7", headers: { "x-client-type": "mobile" }, body: { mobile: victim.mobile, code, purpose: "login" } });
    assert.equal(v.status, 200, v.text);
  });
  it("ENUM-1: otp/send must answer identically for registered and unregistered numbers (including inside the cooldown window)", async () => {
    const real = await makeMember();
    const ghost = mobileOf(`${RUN}88`);
    const r1 = await call("POST", "/api/auth/otp/send", { body: { mobile: real.mobile, purpose: "login" } });
    const g1 = await call("POST", "/api/auth/otp/send", { body: { mobile: ghost, purpose: "login" } });
    const r2 = await call("POST", "/api/auth/otp/send", { body: { mobile: real.mobile, purpose: "login" } });
    const g2 = await call("POST", "/api/auth/otp/send", { body: { mobile: ghost, purpose: "login" } });
    assert.equal(r2.status, g2.status, `second request: registered=${r2.status} unregistered=${g2.status} (oracle)`);
    assert.equal(r1.status, g1.status);
  });
  it("ENUM-2: forgot-password must not reveal registration through status codes", async () => {
    const real = await makeMember(); const ghost = mobileOf(`${RUN}87`);
    const a = await call("POST", "/api/auth/forgot-password", { body: { action: "request_otp", mobile: real.mobile } });
    const b = await call("POST", "/api/auth/forgot-password", { body: { action: "request_otp", mobile: ghost } });
    assert.equal(a.status, b.status);
    const a2 = await call("POST", "/api/auth/forgot-password", { body: { action: "request_otp", mobile: real.mobile } });
    const b2 = await call("POST", "/api/auth/forgot-password", { body: { action: "request_otp", mobile: ghost } });
    assert.equal(a2.status, b2.status, `repeat: registered=${a2.status} unregistered=${b2.status}`);
    assert.equal(a2.json?.ok, b2.json?.ok);
  });
  it("ENUM-3: registration conflict does not reveal WHICH field (mobile vs email) collided, nor leak ids", async () => {
    const m = await makeMember();
    const dupMobile = await reg(m.mobile, null);
    const dupEmail = await reg(mobileOf(`${RUN}86`), m.email);
    assert.equal(dupMobile.json?.error, dupEmail.json?.error);
    assert.ok(!dupMobile.text.includes(m.id));
  });
  it("ENUM-4: timing — login for an existing vs non-existing account differs by < 35%", async () => {
    const m = await makeMember();
    const time = async (id: string) => { const xs: number[] = []; for (let i = 0; i < 6; i++) xs.push((await call("POST", "/api/auth/login", { body: { identifier: id, password: "WrongPassword123!" } })).ms); xs.sort((a, b) => a - b); return xs[3]!; };
    const real = await time(m.mobile + "");
    const ghost = await time(mobileOf(`${RUN}85`));
    assert.ok(Math.abs(real - ghost) / Math.max(real, ghost) < 0.35, `real=${real.toFixed(0)}ms ghost=${ghost.toFixed(0)}ms`);
  });
});

describe("ATK-1 identity normalisation & mass assignment", () => {
  it("NORM-1: the same mobile in different spellings must not create a second account", async () => {
    const base = mobileOf(`${RUN}71`);
    assert.equal((await reg(base, null)).status, 200);
    for (const v of [`+91${base}`, `91${base}`, `0${base}`, `+91 ${base.slice(0, 5)} ${base.slice(5)}`, `${base.slice(0, 5)}-${base.slice(5)}`]) {
      const r = await reg(v, null);
      assert.notEqual(r.status, 200, `variant ${v} created a duplicate account`);
    }
  });
  it("NORM-2: email case variants must not create duplicates, and login must work case-insensitively", async () => {
    const e = `Mixed${RUN}@Example.COM`;
    const r1 = await reg(mobileOf(`${RUN}72`), e);
    assert.equal(r1.status, 200, r1.text);
    const r2 = await reg(mobileOf(`${RUN}73`), e.toLowerCase());
    assert.notEqual(r2.status, 200, "case-variant email created a duplicate account");
    const l = await call("POST", "/api/auth/login", { body: { identifier: e.toUpperCase(), password: PASSWORD } });
    assert.equal(l.status, 200, "login by differently-cased email");
  });
  it("NORM-3: Unicode digits / homoglyph mobiles are rejected, not coerced", async () => {
    for (const v of ["٩٨١٠٠٠٠٠٠١", "９８１０００００１２", "98100000１2"]) {
      const r = await reg(v, null);
      assert.ok(r.status >= 400 && r.status < 500, `${v} -> ${r.status}`);
    }
  });
  it("MASS-1: register ignores smuggled authority fields (role, status, phoneVerifiedAt, id, officeCreated)", async () => {
    const mob = mobileOf(`${RUN}74`);
    const r = await reg(mob, null, { role: "SUPER_ADMIN", accountStatus: "ACTIVE", phoneVerifiedAt: new Date().toISOString(), id: "00000000-0000-0000-0000-000000000001", officeCreated: true, isElite: true, blueShieldVerified: true, onboardingStage: 9 });
    assert.equal(r.status, 200, r.text);
    const [u] = await db.select().from(users).where(eq(users.phoneE164, mob));
    assert.equal(u!.role, "MEMBER");
    assert.equal(u!.phoneVerifiedAt, null, "phone must NOT be pre-verified");
    assert.equal(u!.officeCreated, false);
    assert.notEqual(u!.id, "00000000-0000-0000-0000-000000000001");
  });
  it("MASS-2: prototype-pollution payloads do not poison the server", async () => {
    await call("POST", "/api/auth/login", { raw: '{"__proto__":{"isAdmin":true,"role":"SUPER_ADMIN"},"constructor":{"prototype":{"x":1}},"identifier":"a","password":"b"}', headers: { "content-type": "application/json" } });
    const m = await makeMember();
    const me = await call("GET", "/api/profile/me", { token: m.token });
    assert.equal(me.status, 200);
    assert.notEqual(me.json?.user?.role, "SUPER_ADMIN");
    const staff = await call("GET", "/api/studio/overview", { token: m.token });
    assert.equal(staff.status, 403);
  });
});

describe("ATK-1 sessions & impersonation", () => {
  it("SESS-1: tokens are long, unique and unguessable-looking", async () => {
    const m = await makeMember();
    const toks = new Set<string>();
    for (let i = 0; i < 12; i++) toks.add(await loginToken(m));
    assert.equal(toks.size, 12);
    for (const t of toks) assert.ok(t.length >= 43 && /^[A-Za-z0-9_-]+$/.test(t), `weak token format ${t.length}`);
  });
  it("SESS-2: the DB stores only a hash of the token, never the token", async () => {
    const m = await makeMember();
    const rows = await db.select().from(sessions).where(eq(sessions.userId, m.id));
    assert.ok(rows.length >= 1);
    for (const r of rows) assert.notEqual(r.tokenHash, m.token);
  });
  it("SESS-3: token in query string / body / odd headers is NOT accepted", async () => {
    const m = await makeMember();
    assert.equal((await call("GET", `/api/profile/me?token=${m.token}&sessionToken=${m.token}`)).status, 401);
    assert.equal((await call("GET", "/api/profile/me", { headers: { "x-session-token": m.token, "x-auth-token": m.token } })).status, 401);
    assert.equal((await call("GET", "/api/profile/me", { headers: { authorization: `Basic ${m.token}` } })).status, 401);
    assert.equal((await call("GET", "/api/profile/me", { headers: { authorization: `Bearer ${m.token}x` } })).status, 401);
    assert.equal((await call("GET", "/api/profile/me", { headers: { authorization: `Bearer ${m.token.slice(0, -1)}` } })).status, 401);
  });
  it("SESS-4: a bad bearer token must not silently fall back to a valid cookie of someone else (no mixing)", async () => {
    const m = await makeMember();
    const r = await call("GET", "/api/profile/me", { headers: { authorization: "Bearer garbage" }, cookie: `js_session=${m.token}` });
    assert.equal(r.status, 401);
  });
  it("SESS-5: password reset revokes every existing session and the old password", async () => {
    const m = await makeMember();
    const { code } = await otpFor(m.mobile, "reset");
    const r = await call("POST", "/api/auth/forgot-password", { body: { action: "reset_password", mobile: m.mobile, code, newPassword: "BrandNewPassword99!" } });
    assert.equal(r.status, 200, r.text);
    assert.equal((await call("GET", "/api/profile/me", { token: m.token })).status, 401);
    assert.notEqual((await call("POST", "/api/auth/login", { body: { identifier: m.mobile, password: PASSWORD } })).status, 200);
    assert.equal((await call("POST", "/api/auth/login", { body: { identifier: m.mobile, password: "BrandNewPassword99!" } })).status, 200);
    // and the reset code cannot be reused
    assert.notEqual((await call("POST", "/api/auth/forgot-password", { body: { action: "reset_password", mobile: m.mobile, code, newPassword: "AnotherPassword99!" } })).status, 200);
  });
  it("SESS-6: acting-as cookie/header for a user who did NOT delegate to me is ignored and leaks nothing", async () => {
    const me = await makeMember(); const victim = await makeMember("bride");
    for (const r of [
      await call("GET", "/api/profile/me", { token: me.token, headers: { "x-acting-as": victim.id } }),
      await call("GET", "/api/profile/me", { token: me.token, cookie: `js_acting_as=${victim.id}` }),
    ]) {
      assert.ok(!r.text.includes(victim.id) && !r.text.includes(victim.mobile) && !r.text.includes(victim.email), "victim data leaked via acting-as");
    }
    const mut = await call("PATCH", "/api/profile/me", { token: me.token, headers: { "x-acting-as": victim.id }, body: { action: "pause_toggle", isPaused: true } });
    const [vu] = await db.select().from(users).where(eq(users.id, victim.id));
    assert.equal(vu!.accountStatus, "ACTIVE", `victim was paused through a forged acting-as (status ${mut.status})`);
  });
  it("SESS-7: cross-instance session validity (token minted on A works on B, revoked on A is dead on B)", async () => {
    const m = await makeMember();
    assert.equal((await call("GET", "/api/profile/me", { base: B, token: m.token })).status, 200);
    await call("POST", "/api/auth/logout", { token: m.token });
    assert.equal((await call("GET", "/api/profile/me", { base: B, token: m.token })).status, 401);
  });
});
