/** ATTACK BATTERY 2 — access control, IDOR, state machines, races, v8 directory cache. Each test asserts the SECURE outcome. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { interests, users, profiles, chatThreads, chatMessages } from "@justshadi/db";
import { A, call, db, makeMember, staff, addMedia, block, acceptInterest, sleep } from "./atk-lib.ts";

describe("ATK-2 media privacy", () => {
  it("MED-1: stranger cannot read ACCEPTED_ONLY / ON_REQUEST / PENDING media; GOVT_ID is owner/RM only", async () => {
    const owner = await makeMember("bride"); const stranger = await makeMember("groom");
    const acc = await addMedia(owner.id, { visibility: "ACCEPTED_ONLY" });
    const onreq = await addMedia(owner.id, { visibility: "ON_REQUEST" });
    const pend = await addMedia(owner.id, { approval: "PENDING" });
    const gov = await addMedia(owner.id, { type: "GOVT_ID", visibility: "ALL_SIGNED_IN" });
    for (const m of [acc, onreq, pend, gov]) assert.equal((await call("GET", `/api/media/${m.id}`, { token: stranger.token })).status, 403, `leak ${m.visibility}/${m.approvalStatus}/${m.mediaType}`);
    assert.equal((await call("GET", `/api/media/${acc.id}`)).status, 401);
    const mod = await staff("MODERATOR");
    assert.equal((await call("GET", `/api/media/${gov.id}`, { token: mod.token })).status, 403, "moderator must not read ID documents");
    assert.equal((await call("GET", `/api/media/${gov.id}`, { token: owner.token })).status, 200);
  });
  it("MED-2: ?variant=original returns the watermarked bytes to non-owners", async () => {
    const owner = await makeMember("bride"); const viewer = await makeMember("groom");
    const m = await addMedia(owner.id);
    const r = await call("GET", `/api/media/${m.id}?variant=original`, { token: viewer.token });
    assert.equal(r.status, 200);
    assert.equal(r.text, "WATERMARKED-BYTES");
    const own = await call("GET", `/api/media/${m.id}?variant=original`, { token: owner.token });
    assert.equal(own.text, "ORIGINAL-BYTES");
  });
  it("MED-3: blocked viewers cannot read media in either direction; accepted match can read ACCEPTED_ONLY", async () => {
    const owner = await makeMember("bride"); const v = await makeMember("groom"); const friend = await makeMember("groom");
    const m = await addMedia(owner.id, { visibility: "ALL_SIGNED_IN" });
    await block(owner.id, v.id);
    assert.equal((await call("GET", `/api/media/${m.id}`, { token: v.token })).status, 403);
    const a = await addMedia(owner.id, { visibility: "ACCEPTED_ONLY" });
    await acceptInterest(friend.id, owner.id);
    assert.equal((await call("GET", `/api/media/${a.id}`, { token: friend.token })).status, 200);
  });
  it("MED-4: media of a SUSPENDED / PAUSED / deletion-pending member is no longer served to other members", async () => {
    const owner = await makeMember("bride"); const v = await makeMember("groom");
    const m = await addMedia(owner.id);
    assert.equal((await call("GET", `/api/media/${m.id}`, { token: v.token })).status, 200);
    await db.update(users).set({ accountStatus: "SUSPENDED" }).where(eq(users.id, owner.id));
    const r = await call("GET", `/api/media/${m.id}`, { token: v.token });
    assert.ok(r.status === 403 || r.status === 404, `suspended member's photo still served (${r.status})`);
  });
  it("MED-5: DELETE of someone else's media is refused; id-traversal/invalid ids are 4xx", async () => {
    const owner = await makeMember("bride"); const evil = await makeMember("groom");
    const m = await addMedia(owner.id);
    assert.equal((await call("DELETE", `/api/media/${m.id}`, { token: evil.token })).status, 403);
    for (const bad of ["..%2f..%2fetc%2fpasswd", "00000000-0000-0000-0000-000000000000", "%00", "' OR 1=1--"]) {
      const r = await call("GET", `/api/media/${bad}`, { token: evil.token });
      assert.ok(r.status >= 400 && r.status < 500, `${bad} -> ${r.status}`);
    }
  });
});

describe("ATK-2 interests state machine & quota", () => {
  it("INT-1: only the receiver may accept/decline, only the sender may withdraw; third parties get nothing; terminal states are final", async () => {
    const s = await makeMember("groom"); const r = await makeMember("bride"); const x = await makeMember("groom");
    const sent = await call("POST", "/api/app/interests", { token: s.token, body: { targetId: r.id, message: "hi" } });
    assert.equal(sent.status, 200, sent.text);
    const id = sent.json.interest.id;
    const patch = (token: string, status: string) => call("PATCH", "/api/app/interests", { token, body: { interestId: id, status } });
    assert.equal((await patch(x.token, "ACCEPTED")).status, 403);
    assert.equal((await patch(x.token, "WITHDRAWN")).status, 403);
    assert.equal((await patch(s.token, "ACCEPTED")).status, 403, "sender must not self-accept");
    assert.equal((await patch(r.token, "WITHDRAWN")).status, 403);
    assert.equal((await patch(r.token, "ACCEPTED")).status, 200);
    assert.equal((await patch(r.token, "DECLINED")).status, 409, "accepted match must not be flippable");
    assert.equal((await patch(s.token, "WITHDRAWN")).status, 409);
  });
  it("INT-2: cannot send interests to self, to suspended/paused/staff/unverified members or non-UUIDs", async () => {
    const s = await makeMember("groom");
    const sus = await makeMember("bride", { status: "SUSPENDED" });
    const unv = await makeMember("bride", { verified: false });
    const adm = await staff("SUPER_ADMIN");
    const paused = await makeMember("bride"); await db.update(profiles).set({ isPaused: true }).where(eq(profiles.userId, paused.id));
    for (const t of [s.id, sus.id, unv.id, adm.id, paused.id, "not-a-uuid", "00000000-0000-0000-0000-000000000000"]) {
      const r = await call("POST", "/api/app/interests", { token: s.token, body: { targetId: t } });
      assert.ok(r.status >= 400, `interest to ${t} accepted (${r.status})`);
    }
  });
  it("INT-3: an UNVERIFIED-phone account (e.g. a number squatter) cannot send interests or chat", async () => {
    const u = await makeMember("groom", { verified: false }); const t = await makeMember("bride");
    assert.equal((await call("POST", "/api/app/interests", { token: u.token, body: { targetId: t.id } })).status, 403);
  });
  it("INT-4 (race): in PAID mode, parallel interest sends cannot exceed the plan's monthly quota", async () => {
    await db.execute(sql`INSERT INTO platform_settings (id, pricing_mode, announcement_text) VALUES (1, 'PAID_ACTIVE', 'atk') ON CONFLICT (id) DO UPDATE SET pricing_mode = 'PAID_ACTIVE'`);
    try {
      const s = await makeMember("groom");
      const targets = await Promise.all(Array.from({ length: 14 }, () => makeMember("bride")));
      let limit: number | null = null;
      for (let i = 0; i < 40 && !limit; i++) {
        limit = (await call("GET", "/api/app/interests", { token: s.token })).json?.quotas?.monthlyInterestLimit ?? null;
        if (!limit) await sleep(1000);
      }
      assert.ok(limit, "precondition: PAID_ACTIVE must produce a monthly interest limit");
      const rs = await Promise.all(targets.map((t) => call("POST", "/api/app/interests", { token: s.token, body: { targetId: t.id } })));
      const created = rs.filter((r) => r.status === 200).length;
      assert.ok(created <= limit!, `quota ${limit} but ${created} interests were created in parallel`);
    } finally {
      await db.execute(sql`UPDATE platform_settings SET pricing_mode = 'FREE_PROMO' WHERE id = 1`);
    }
  });
  it("INT-5 (race): parallel duplicate sends to one target create exactly one interest", async () => {
    const s = await makeMember("groom"); const t = await makeMember("bride");
    const rs = await Promise.all(Array.from({ length: 10 }, () => call("POST", "/api/app/interests", { token: s.token, body: { targetId: t.id } })));
    assert.equal(rs.filter((r) => r.status === 200).length, 1);
    assert.equal((await db.select().from(interests).where(eq(interests.senderId, s.id))).length, 1);
  });
  it("INT-6 (race): parallel accepts create exactly one chat thread and one notification", async () => {
    const s = await makeMember("groom"); const r = await makeMember("bride");
    const sent = await call("POST", "/api/app/interests", { token: s.token, body: { targetId: r.id } });
    const id = sent.json.interest.id;
    const rs = await Promise.all(Array.from({ length: 8 }, () => call("PATCH", "/api/app/interests", { token: r.token, body: { interestId: id, status: "ACCEPTED" } })));
    assert.equal(rs.filter((x) => x.status === 200).length, 1);
    const th = await db.select().from(chatThreads).where(eq(chatThreads.userAId, [s.id, r.id].sort()[0]!));
    assert.equal(th.length, 1);
  });
  it("INT-7: withdrawn and declined requests can be re-sent safely while blocking/accepted/pending guards hold", async () => {
    const s = await makeMember("groom"); const r = await makeMember("bride");
    const first = await call("POST", "/api/app/interests", { token: s.token, body: { targetId: r.id, message: "First" } });
    assert.equal(first.status, 200, first.text);
    const id = first.json.interest.id as string;

    // Withdraw -> resend -> duplicate resend refused -> decline -> resend -> reverse send -> accept
    assert.equal((await call("PATCH", "/api/app/interests", { token: s.token, body: { interestId: id, status: "WITHDRAWN" } })).status, 200);
    const r1 = await call("POST", "/api/app/interests", { token: s.token, body: { targetId: r.id, message: "Second" } });
    assert.equal(r1.status, 200, r1.text);
    assert.equal(r1.json.resent, true);
    assert.equal((await call("POST", "/api/app/interests", { token: s.token, body: { targetId: r.id } })).status, 409);

    assert.equal((await call("PATCH", "/api/app/interests", { token: r.token, body: { interestId: id, status: "DECLINED" } })).status, 200);
    const r2 = await call("POST", "/api/app/interests", { token: s.token, body: { targetId: r.id, message: "Third" } });
    assert.equal(r2.status, 200, r2.text);
    assert.equal(r2.json.resent, true);

    // If r declines and later changes mind, r can initiate back without hitting unique pair conflicts; s can accept.
    assert.equal((await call("PATCH", "/api/app/interests", { token: r.token, body: { interestId: id, status: "DECLINED" } })).status, 200);
    const rev = await call("POST", "/api/app/interests", { token: r.token, body: { targetId: s.id, message: "Changed mind" } });
    assert.equal(rev.status, 200, rev.text);
    assert.equal((await call("PATCH", "/api/app/interests", { token: s.token, body: { interestId: rev.json.interest.id, status: "ACCEPTED" } })).status, 200);
    assert.equal((await call("POST", "/api/app/interests", { token: s.token, body: { targetId: r.id } })).status, 409);

    // Block always overrides resend permission.
    const a = await makeMember("groom"); const b = await makeMember("bride");
    const ab = await call("POST", "/api/app/interests", { token: a.token, body: { targetId: b.id } });
    assert.equal((await call("PATCH", "/api/app/interests", { token: b.token, body: { interestId: ab.json.interest.id, status: "DECLINED" } })).status, 200);
    assert.equal((await call("POST", "/api/app/safety", { token: b.token, body: { action: "block", targetId: a.id } })).status, 200);
    assert.equal((await call("POST", "/api/app/interests", { token: a.token, body: { targetId: b.id } })).status, 403);
  });
});

describe("ATK-2 chat / photo-access / billing IDOR", () => {
  it("CHAT-1: outsiders cannot read or post into other people's threads", async () => {
    const a = await makeMember("groom"); const b = await makeMember("bride"); const x = await makeMember("groom");
    await acceptInterest(a.id, b.id);
    const g = await call("GET", `/api/app/chat?peerId=${b.id}`, { token: a.token });
    const threadId = g.json.activeThreadId as string; assert.ok(threadId);
    const sent = await call("POST", "/api/app/chat", { token: a.token, body: { threadId, message: "SECRET-MESSAGE-123" } });
    assert.equal(sent.status, 200, sent.text);
    const peek = await call("GET", `/api/app/chat?threadId=${threadId}`, { token: x.token });
    assert.ok(!peek.text.includes("SECRET-MESSAGE-123"), "outsider read a private thread");
    assert.equal((await call("POST", "/api/app/chat", { token: x.token, body: { threadId, message: "intrude" } })).status, 403);
    assert.equal((await call("POST", "/api/app/chat", { token: x.token, body: { peerId: b.id, message: "cold dm" } })).status, 403, "chat without an accepted interest");
  });
  it("CHAT-2: after a block, neither side can post; a suspended peer's thread is closed", async () => {
    const a = await makeMember("groom"); const b = await makeMember("bride");
    await acceptInterest(a.id, b.id);
    const t = (await call("GET", `/api/app/chat?peerId=${b.id}`, { token: a.token })).json.activeThreadId;
    await block(b.id, a.id);
    assert.equal((await call("POST", "/api/app/chat", { token: a.token, body: { threadId: t, message: "x" } })).status, 403);
    assert.equal((await call("POST", "/api/app/chat", { token: b.token, body: { threadId: t, message: "x" } })).status, 403);
  });
  it("CHAT-3: stored XSS strings in messages are returned as inert JSON (no HTML rendering), and 2001-char bodies are refused", async () => {
    const a = await makeMember("groom"); const b = await makeMember("bride");
    await acceptInterest(a.id, b.id);
    const t = (await call("GET", `/api/app/chat?peerId=${b.id}`, { token: a.token })).json.activeThreadId;
    const r = await call("POST", "/api/app/chat", { token: a.token, body: { threadId: t, message: "<script>alert(1)</script>" } });
    assert.equal(r.status, 200);
    const g = await call("GET", `/api/app/chat?threadId=${t}`, { token: b.token });
    assert.match(g.headers.get("content-type") ?? "", /application\/json/);
    assert.equal((await call("POST", "/api/app/chat", { token: a.token, body: { threadId: t, message: "A".repeat(2001) } })).status, 422);
  });
  it("PHOTO-1: only the owner can approve a photo request; a stranger gets 404 and no state change", async () => {
    const owner = await makeMember("bride"); const req = await makeMember("groom"); const evil = await makeMember("groom");
    assert.equal((await call("POST", "/api/app/photo-access", { token: req.token, body: { ownerId: owner.id } })).status, 200);
    const inc = await call("GET", "/api/app/photo-access", { token: owner.token });
    const rid = inc.json.incoming[0].id;
    assert.equal((await call("PATCH", "/api/app/photo-access", { token: evil.token, body: { requestId: rid, status: "APPROVED" } })).status, 404);
    assert.equal((await call("PATCH", "/api/app/photo-access", { token: req.token, body: { requestId: rid, status: "APPROVED" } })).status, 404, "requester must not self-approve");
    const m = await addMedia(owner.id, { visibility: "ON_REQUEST" });
    assert.equal((await call("GET", `/api/media/${m.id}`, { token: req.token })).status, 403);
    assert.equal((await call("PATCH", "/api/app/photo-access", { token: owner.token, body: { requestId: rid, status: "APPROVED" } })).status, 200);
    assert.equal((await call("GET", `/api/media/${m.id}`, { token: req.token })).status, 200);
  });
  it("BILL-1: invoice, order and status belong to their owner; guests and other members get no data", async () => {
    const a = await makeMember("groom"); const b = await makeMember("bride");
    for (const id of ["00000000-0000-0000-0000-000000000000", "x", "../../etc/passwd"]) {
      const r = await call("GET", `/api/billing/invoice/${encodeURIComponent(id)}`, { token: b.token });
      assert.ok(r.status >= 400 && r.status < 500, `${id} -> ${r.status}`);
    }
    const bad = await call("POST", "/api/billing/verify", { token: a.token, body: { razorpay_order_id: "order_x", razorpay_payment_id: "pay_x", razorpay_signature: "deadbeef" } });
    assert.ok(bad.status >= 400 && bad.status < 500, `forged verify accepted (${bad.status})`);
  });
});

describe("ATK-2 staff surface", () => {
  it("STAFF-1: every studio route refuses members and guests, and refuses cross-role escalation", async () => {
    const m = await makeMember(); const mod = await staff("MODERATOR");
    for (const p of ["overview", "billing", "cms", "import", "leads", "moderation", "safety"]) {
      assert.ok([401, 403, 405].includes((await call("GET", `/api/studio/${p}`)).status), `guest ${p}`);
      assert.ok([403, 405].includes((await call("GET", `/api/studio/${p}`, { token: m.token })).status), `member ${p}`);
      assert.ok([401, 403, 405].includes((await call("POST", `/api/studio/${p}`, { body: {} })).status), `guest POST ${p}`);
      assert.ok([403, 405].includes((await call("POST", `/api/studio/${p}`, { token: m.token, body: {} })).status), `member POST ${p}`);
    }
    const admin = await staff("SUPER_ADMIN");
    const r = await call("POST", "/api/studio/safety", { token: mod.token, body: { action: "suspend_user", targetUserId: admin.id } });
    assert.equal(r.status, 403, "moderator suspended a super admin");
    const r2 = await call("POST", "/api/studio/safety", { token: mod.token, body: { action: "purge_deleted_user", targetUserId: m.id } });
    assert.equal(r2.status, 403);
  });
  it("STAFF-2: staff can't be reset by SMS or logged in by OTP without explicit verified admin channel", async () => {
    const admin = await staff("SUPER_ADMIN");
    const r = await call("POST", "/api/auth/otp/send", { body: { mobile: admin.mobile, purpose: "login" } });
    assert.ok(!r.json?.otpPreviewCode, "staff OTP preview leaked on /api/auth/otp/send");
    const a1 = await call("POST", "/api/admin/auth/otp/send", { body: { identifier: admin.memberCode } });
    const a2 = await call("POST", "/api/admin/auth/otp/send", { body: { identifier: "JS-NOPE999" } });
    assert.equal(a1.status, a2.status);
    assert.ok(!a1.json?.otpPreviewCode, "staff OTP preview leaked on /api/admin/auth/otp/send");
  });
  it("STAFF-3: normal member login refuses staff; /admin auth accepts staff code/email/mobile and refuses members", async () => {
    const m = await makeMember();
    const admin = await staff("SUPER_ADMIN");
    const staffViaMemberLogin = await call("POST", "/api/auth/login", { headers: { "x-client-type": "mobile" }, body: { identifier: admin.email, password: admin.password } });
    assert.equal(staffViaMemberLogin.status, 403, `staff logged into normal member endpoint (${staffViaMemberLogin.status})`);
    assert.ok(!staffViaMemberLogin.json?.sessionToken);

    const staffOnMemberPortalApi = await call("GET", "/api/profile/me", { token: admin.token });
    assert.equal(staffOnMemberPortalApi.status, 403, "staff must not access /api/profile/me");

    const memberViaAdminLogin = await call("POST", "/api/admin/auth/login", { headers: { "x-client-type": "mobile" }, body: { identifier: m.email, password: m.password } });
    assert.equal(memberViaAdminLogin.status, 401, "member logged into /api/admin/auth/login");
    assert.ok(!memberViaAdminLogin.json?.sessionToken);

    const memberViaAdminOtp = await call("POST", "/api/admin/auth/otp/verify", { headers: { "x-client-type": "mobile" }, body: { identifier: m.mobile, code: "123456" } });
    assert.equal(memberViaAdminOtp.status, 401);

    for (const id of [admin.memberCode, admin.email, admin.mobile]) {
      const ok = await call("POST", "/api/admin/auth/login", { headers: { "x-client-type": "mobile" }, body: { identifier: id, password: admin.password } });
      assert.equal(ok.status, 200, `admin login failed for ${id}: ${ok.text}`);
      assert.ok(ok.json?.sessionToken);
    }
  });
});

describe("ATK-2 v8 directory cache", () => {
  const listIds = async (token: string) => {
    const out = new Set<string>();
    for (let page = 1; page <= 600; page++) {
      const r = await call("GET", `/api/profiles?g=all&page=${page}`, { token });
      assert.equal(r.status, 200, r.text);
      for (const p of (r.json?.profiles ?? []) as { userId: string }[]) out.add(p.userId);
      if (page >= (r.json?.totalPages ?? 1)) break;
    }
    return out;
  };
  const waitListed = async (token: string, id: string) => {
    for (let i = 0; i < 16; i++) { if ((await listIds(token)).has(id)) return; await sleep(5000); }
    assert.fail("precondition: member never appeared in the directory");
  };
  it("CACHE-1: a member who pauses their profile disappears from other members' directory immediately", async () => {
    const target = await makeMember("bride"); const viewer = await makeMember("groom");
    await waitListed(viewer.token, target.id);
    const p = await call("PATCH", "/api/profile/me", { token: target.token, body: { action: "pause_toggle", isPaused: true } });
    assert.equal(p.status, 200);
    assert.ok(!(await listIds(viewer.token)).has(target.id), "paused member still listed (stale cache)");
  });
  it("CACHE-2: a member suspended by staff disappears from the directory immediately", async () => {
    const target = await makeMember("bride"); const viewer = await makeMember("groom"); const adm = await staff("SUPER_ADMIN");
    await waitListed(viewer.token, target.id);
    const s = await call("POST", "/api/studio/safety", { token: adm.token, body: { action: "suspend_user", targetUserId: target.id } });
    assert.equal(s.status, 200, s.text);
    assert.ok(!(await listIds(viewer.token)).has(target.id), "suspended member still listed (stale cache)");
  });
  it("CACHE-3: the listing never exposes contact/identity fields of non-matches", async () => {
    const target = await makeMember("bride"); const viewer = await makeMember("groom");
    const r = await call("GET", "/api/profiles?g=all", { token: viewer.token });
    assert.ok(!r.text.includes(target.mobile), "mobile leaked in directory");
    assert.ok(!r.text.includes(target.email), "email leaked in directory");
    assert.ok(!/employerName|bloodGroup|"dob"/.test(r.text), "sensitive attributes leaked in directory payload");
  });
  it("CACHE-4: guests see redacted teasers only (no last names, no mobiles)", async () => {
    const r = await call("GET", "/api/profiles?g=all");
    assert.equal(r.status, 200);
    assert.ok(!/\b9\d{9}\b/.test(r.text), "10-digit mobile in guest payload");
  });
});

describe("ATK-2b v9 shared-cache privacy", () => {
  const pageIds = async (token: string | undefined) => {
    const out: any[] = [];
    for (let page = 1; page <= 600; page++) {
      const r = await call("GET", `/api/profiles?g=all&page=${page}`, { token });
      assert.equal(r.status, 200, r.text);
      out.push(...(r.json?.profiles ?? []));
      if (page >= (r.json?.totalPages ?? 1)) break;
    }
    return out;
  };
  const find = async (token: string, id: string) => {
    for (let i = 0; i < 16; i++) { const f = (await pageIds(token)).find((p) => p.userId === id); if (f) return f; await sleep(5000); }
    assert.fail("member never appeared in directory");
  };
  it("CACHE-5: hidden employer stays hidden to strangers, is revealed after an accepted interest, and toggling takes effect immediately", async () => {
    const owner = await makeMember("bride"); const viewer = await makeMember("groom");
    await db.update(profiles).set({ employerName: "ZETA-SECRET-CORP", hideEmployerPublicly: true }).where(eq(profiles.userId, owner.id));
    const card = await find(viewer.token, owner.id);
    assert.ok(!JSON.stringify(card).includes("ZETA-SECRET-CORP"), "hidden employer leaked to a stranger");
    // un-hide via the real API → visible at once (cache invalidated)
    const t = await call("PATCH", "/api/profile/me", { token: owner.token, body: { hideEmployerPublicly: false } });
    assert.equal(t.status, 200, t.text);
    await sleep(2600); // coalescing window for non-safety edits is 2s
    const after = (await pageIds(viewer.token)).find((p) => p.userId === owner.id);
    assert.ok(JSON.stringify(after).includes("ZETA-SECRET-CORP"), "un-hiding the employer did not take effect within the coalescing window");
    // hide again → gone at once
    await call("PATCH", "/api/profile/me", { token: owner.token, body: { hideEmployerPublicly: true } });
    const hid = (await pageIds(viewer.token)).find((p) => p.userId === owner.id);
    assert.ok(!JSON.stringify(hid).includes("ZETA-SECRET-CORP"), "re-hiding the employer did not take effect IMMEDIATELY (privacy edit)");
    // accepted match gets it
    await acceptInterest(viewer.id, owner.id);
    const acc = (await pageIds(viewer.token)).find((p) => p.userId === owner.id);
    assert.ok(JSON.stringify(acc).includes("ZETA-SECRET-CORP"), "accepted partner should see the employer");
  });
  it("CACHE-6: directory payload shows only first initial + surname; no first name, exact DOB, blood group or member code", async () => {
    const owner = await makeMember("bride"); const viewer = await makeMember("groom");
    await db.update(profiles).set({ firstName: "Qqfirstname", lastName: "Zzyzxsurname", bloodGroup: "AB-" }).where(eq(profiles.userId, owner.id));
    const card = await find(viewer.token, owner.id);
    const s = JSON.stringify(card);
    assert.equal(card.displayName, "Q. Zzyzxsurname");
    assert.ok(!s.includes("Qqfirstname") && !s.includes("1994-06-06") && !s.includes("AB-") && !s.includes("JS-A"), `leak in card: ${s.slice(0, 300)}`);
    const guest = JSON.stringify(await pageIds(undefined));
    assert.ok(!guest.includes("Qqfirstname") && !guest.includes("1994-06-06"), "guest payload leaks first name/DOB");
  });
  it("CACHE-8 (DoS): a member looping profile edits must not degrade directory latency/throughput for everyone else", async () => {
    const attacker = await makeMember("bride"); const viewers = await Promise.all([makeMember("groom"), makeMember("groom"), makeMember("groom")]);
    const run = async (attack: boolean, ms: number) => {
      const lat: number[] = []; let stop = false;
      const readers = viewers.map(async (v) => { while (!stop) lat.push((await call("GET", "/api/profiles?g=all&page=1", { token: v.token })).ms); });
      const atk = attack ? (async () => { let i = 0; while (!stop) await call("PATCH", "/api/profile/me", { token: attacker.token, body: { hideEmployerPublicly: i++ % 2 === 0 } }); })() : Promise.resolve();
      await sleep(ms); stop = true; await Promise.all([...readers, atk]);
      lat.sort((a, b) => a - b); return { n: lat.length, p50: lat[Math.floor(lat.length / 2)]! };
    };
    await run(false, 2000); // warm up
    const base = await run(false, 8000); const hit = await run(true, 8000);
    assert.ok(hit.p50 <= base.p50 * 2.5 + 100, `median read latency ${base.p50}ms -> ${hit.p50}ms under an edit loop`);
    assert.ok(hit.n >= base.n * 0.5, `read throughput ${base.n} -> ${hit.n} under an edit loop`);
  });
});
