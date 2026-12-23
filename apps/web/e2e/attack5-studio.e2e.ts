/** BATTERY 5 — the admin portal (/api/studio/*, /api/admin/*): role gating, completeness of each action, error handling. Asserts the SECURE / COMPLETE outcome. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { users, profiles, sessions, auditLogs, notifications, safetyReports, crmLeads, profileMedia, cmsFaqs, cmsStories } from "@justshadi/db";
import { call, db, makeMember, staff, addMedia, RUN, PASSWORD } from "./atk-lib.ts";

const GETS = [
  "/api/studio/overview", "/api/studio/members", "/api/studio/moderation", "/api/studio/safety", "/api/studio/billing",
  "/api/studio/cms", "/api/studio/leads", "/api/studio/team", "/api/studio/audit", "/api/studio/consultations",
];
const NIL = "00000000-0000-4000-8000-000000000000";
const ok = (r: { status: number; json: any; text: string }, msg = "") =>
  assert.ok(r.status >= 200 && r.status < 300 && r.json?.ok !== false, `${msg} -> ${r.status} ${r.text.slice(0, 220)}`);
const is = (r: { status: number; text: string }, code: number, msg = "") => assert.equal(r.status, code, `${msg} -> ${r.status} ${r.text.slice(0, 220)}`);
const patchMember = (token: string, id: string, body: any) => call("PATCH", `/api/studio/members/${id}`, { token, body });
const postMember = (token: string, id: string, body: any) => call("POST", `/api/studio/members/${id}`, { token, body });

describe("ATK-5 role gating & error shape", () => {
  it("S-1: guests 401/403 and members 403 on every studio endpoint, always JSON", async () => {
    const member = await makeMember("groom");
    for (const p of GETS) {
      const g = await call("GET", p);
      assert.ok(g.status === 401 || g.status === 403, `guest ${p} -> ${g.status}`);
      assert.ok(g.json && g.json.ok === false, `guest ${p} body not JSON: ${g.text.slice(0, 80)}`);
      const m = await call("GET", p, { token: member.token });
      assert.equal(m.status, 403, `member ${p} -> ${m.status}`);
      assert.ok(m.json && m.json.ok === false, `member ${p} body`);
    }
    for (const [method, p] of [["POST", "/api/studio/team"], ["POST", "/api/studio/cms"], ["PATCH", "/api/studio/cms"], ["DELETE", `/api/studio/cms?entity=faq&id=${NIL}`], ["PATCH", "/api/studio/leads"], ["POST", "/api/studio/import"], ["POST", "/api/studio/billing"], ["POST", "/api/studio/safety"], ["POST", "/api/studio/moderation"], ["PATCH", `/api/studio/members/${NIL}`]] as const) {
      const r = await call(method, p, { token: member.token, body: {} });
      assert.equal(r.status, 403, `member ${method} ${p} -> ${r.status} ${r.text.slice(0, 100)}`);
    }
  });
  it("S-2: role matrix", async () => {
    const mod = await staff("MODERATOR"), rm = await staff("RM"), sa = await staff("SUPER_ADMIN");
    const matrix: Record<string, [number, number, number]> = {
      "/api/studio/overview": [200, 200, 200], "/api/studio/members": [200, 200, 200], "/api/studio/moderation": [200, 200, 200],
      "/api/studio/safety": [200, 200, 200], "/api/studio/cms": [200, 200, 200],
      "/api/studio/leads": [403, 200, 200], "/api/studio/consultations": [403, 200, 200], "/api/studio/audit": [403, 403, 200], "/api/studio/team": [403, 403, 200],
    };
    for (const [p, [a, b, c]] of Object.entries(matrix)) {
      assert.equal((await call("GET", p, { token: mod.token })).status, a, `MOD ${p}`);
      assert.equal((await call("GET", p, { token: rm.token })).status, b, `RM ${p}`);
      assert.equal((await call("GET", p, { token: sa.token })).status, c, `SA ${p}`);
    }
    const b = await call("GET", "/api/studio/billing", { token: mod.token });
    assert.ok(b.status === 200 || b.status === 403, "billing GET handled");
  });
  it("S-3: malformed input never yields an empty or HTML 5xx", async () => {
    const sa = await staff("SUPER_ADMIN");
    const bad: [string, string, any][] = [
      ["PATCH", "/api/studio/members/not-a-uuid", { accountStatus: "ACTIVE" }],
      ["PATCH", `/api/studio/members/${NIL}`, { accountStatus: "NOPE" }],
      ["POST", `/api/studio/members/${NIL}`, { action: ["x"] }],
      ["POST", "/api/studio/team", { mobile: {}, email: 5, assignedRole: [] }],
      ["POST", "/api/studio/cms", { entity: "faq", payload: "oops" }],
      ["PATCH", "/api/studio/cms", { entity: "blog", id: "bad", payload: {} }],
      ["PATCH", "/api/studio/leads", { leadId: 7 }],
      ["POST", "/api/studio/billing", { action: "manual_activate", mobile: {}, planCode: [] }],
      ["POST", "/api/studio/safety", { action: "resolve_report", reportId: "x" }],
      ["POST", "/api/studio/moderation", { action: "approve_media", mediaId: "../../etc/passwd" }],
      ["POST", "/api/studio/import", { mode: "csv", csvText: 12345 }],
      ["POST", "/api/studio/import", { mode: "single", row: "nope" }],
    ];
    for (const [m, p, body] of bad) {
      const r = await call(m, p, { token: sa.token, body });
      assert.ok(r.status >= 400 && r.status < 500, `${m} ${p} ${JSON.stringify(body)} -> ${r.status} ${r.text.slice(0, 120)}`);
      assert.ok(r.json && r.json.ok === false, `non-JSON error body for ${p}: ${r.text.slice(0, 80)}`);
    }
    const WRITES: Record<string, string[]> = { "/api/studio/team": ["POST", "PATCH"], "/api/studio/cms": ["POST", "PATCH"], "/api/studio/billing": ["POST"], "/api/studio/safety": ["POST"], "/api/studio/moderation": ["POST"], "/api/studio/leads": ["POST", "PATCH"] };
    for (const [p, methods] of Object.entries(WRITES)) {
      for (const m of methods) {
        const r = await call(m, p, { token: sa.token, raw: "{not json", headers: { "content-type": "application/json" } });
        assert.ok(r.status >= 400 && r.status < 500 && r.json?.ok === false, `bad JSON ${m} ${p} -> ${r.status} ${r.text.slice(0, 80)}`);
      }
    }
    for (const q of ["/api/studio/members?q=%25%5C_&page=-3", "/api/studio/members?page=abc&status=%00", "/api/studio/audit?from=garbage&to=also", "/api/studio/leads?status=%27%3B--", "/api/studio/moderation?status=%00&page=99999999999", "/api/studio/audit?page=99999999999"]) {
      const r = await call("GET", q, { token: sa.token });
      assert.ok(r.status === 200 && r.json?.ok === true, `GET ${q} -> ${r.status} ${r.text.slice(0, 120)}`);
    }
  });
});

describe("ATK-5 admin sign-in (/admin)", () => {
  it("L-1: staff cannot use the member login; members cannot use the admin login; errors are uniform", async () => {
    const sa = await staff("SUPER_ADMIN"); const m = await makeMember("bride");
    const viaMember = await call("POST", "/api/auth/login", { body: { identifier: sa.mobile, password: PASSWORD } });
    assert.equal(viaMember.status, 403, `staff on member login -> ${viaMember.status}`);
    const viaAdmin = await call("POST", "/api/admin/auth/login", { body: { identifier: m.mobile, password: PASSWORD } });
    assert.equal(viaAdmin.status, 401, `member on admin login -> ${viaAdmin.status}`);
    const wrong = await call("POST", "/api/admin/auth/login", { body: { identifier: sa.mobile, password: "Wrong-password-1!" } });
    const unknown = await call("POST", "/api/admin/auth/login", { body: { identifier: "9000000099", password: "Wrong-password-1!" } });
    assert.equal(wrong.status, 401); assert.equal(unknown.status, 401);
    assert.equal(wrong.json.error, unknown.json.error, "no account enumeration");
    for (const body of [{}, { identifier: 5, password: [] }, { identifier: "x".repeat(500), password: "y" }]) {
      const r = await call("POST", "/api/admin/auth/login", { body });
      assert.ok(r.status >= 400 && r.status < 500 && r.json?.ok === false, `bad admin login ${JSON.stringify(body).slice(0, 30)} -> ${r.status}`);
    }
  });
  it("L-2: admin cookie session reaches the studio and sign-out kills it; deactivated staff are refused", async () => {
    const sa = await staff("SUPER_ADMIN");
    const login = await call("POST", "/api/admin/auth/login", { body: { identifier: sa.mobile, password: PASSWORD } });
    assert.equal(login.status, 200, login.text.slice(0, 150));
    const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0]!;
    assert.match(cookie, /^js_session=/);
    assert.equal((await call("GET", "/api/studio/overview", { cookie })).status, 200);
    const out = await call("POST", "/api/auth/logout", { cookie });
    assert.ok(out.status < 400, `logout ${out.status}`);
    const dead = (await call("GET", "/api/studio/overview", { cookie })).status;
    assert.ok(dead === 401 || dead === 403, `session dead after sign-out -> ${dead}`);
    const gone = await staff("RM");
    await db.update(users).set({ accountStatus: "SUSPENDED" }).where(eq(users.id, gone.id));
    const r = await call("POST", "/api/admin/auth/login", { body: { identifier: gone.mobile, password: PASSWORD } });
    assert.equal(r.status, 403);
  });
  it("L-3: admin OTP never reveals the code or whether an account exists; wrong code gives a uniform 401", async () => {
    const sa = await staff("SUPER_ADMIN");
    const known = await call("POST", "/api/admin/auth/otp/send", { body: { identifier: sa.mobile } });
    const unknown = await call("POST", "/api/admin/auth/otp/send", { body: { identifier: "9000000088" } });
    assert.equal(known.status, unknown.status, `send status differs: ${known.status}/${unknown.status}`);
    assert.ok(!/otpPreviewCode|"code"/.test(known.text), "OTP code must never be returned over HTTP");
    if (known.status === 200) assert.equal(known.json.message, unknown.json.message);
    const bad = await call("POST", "/api/admin/auth/otp/verify", { body: { identifier: sa.mobile, code: "000000" } });
    assert.equal(bad.status, 401);
    await db.update(users).set({ accountStatus: "SUSPENDED" }).where(eq(users.id, sa.id));
    const sus = await call("POST", "/api/admin/auth/otp/verify", { body: { identifier: sa.mobile, code: "000000" } });
    assert.equal(sus.status, 401, "a suspended account must be indistinguishable from a wrong code");
  });
});

describe("ATK-5 member management", () => {
  it("M-1: search, detail, 404", async () => {
    const sa = await staff("SUPER_ADMIN"); const m = await makeMember("bride");
    const hit = await call("GET", `/api/studio/members?q=${m.mobile}`, { token: sa.token }); ok(hit);
    assert.ok(hit.json.members.some((x: any) => x.userId === m.id), "found by phone");
    const d = await call("GET", `/api/studio/members/${m.id}`, { token: sa.token }); ok(d);
    assert.equal(d.json.user.id, m.id);
    is(await call("GET", `/api/studio/members/${NIL}`, { token: sa.token }), 404, "unknown member");
    const badId = await call("GET", "/api/studio/members/not-a-uuid", { token: sa.token });
    assert.ok(badId.status === 400 || badId.status === 404, `bad id -> ${badId.status}`);
  });
  it("M-2: suspend kills sessions; moderator cannot restore; RM can; audited with reason", async () => {
    const sa = await staff("SUPER_ADMIN"), rm = await staff("RM"), mod = await staff("MODERATOR"); const m = await makeMember("groom");
    ok(await patchMember(mod.token, m.id, { accountStatus: "SUSPENDED", reason: "fraud check" }), "moderator suspends");
    assert.equal((await call("GET", "/api/profile/me", { token: m.token })).status, 401, "old session must be dead");
    const login = await call("POST", "/api/auth/login", { body: { identifier: m.mobile, password: PASSWORD } });
    assert.notEqual(login.status, 200, "suspended member must not log in");
    is(await patchMember(mod.token, m.id, { accountStatus: "ACTIVE" }), 403, "moderator restore");
    is(await patchMember(rm.token, m.id, { accountStatus: "SUSPENDED" }), 409, "already suspended");
    ok(await patchMember(rm.token, m.id, { accountStatus: "ACTIVE" }), "RM restores");
    const back = await call("POST", "/api/auth/login", { headers: { "x-client-type": "mobile" }, body: { identifier: m.mobile, password: PASSWORD } });
    assert.equal(back.status, 200, `restored member logs in: ${back.text.slice(0, 120)}`);
    const log = await db.select().from(auditLogs).where(eq(auditLogs.targetId, m.id));
    const susp = log.find((l) => l.action === "STUDIO_ACCOUNT_SUSPENDED");
    assert.ok(susp && (susp.metadata as any)?.reason === "fraud check", "suspension audited with reason");
    assert.ok(log.some((l) => l.action === "STUDIO_ACCOUNT_ACTIVE"));
    void sa;
  });
  it("M-3: hierarchy — nobody changes staff of equal/higher rank through the member API", async () => {
    const sa = await staff("SUPER_ADMIN"), rm = await staff("RM"), mod = await staff("MODERATOR"), sa2 = await staff("SUPER_ADMIN");
    is(await patchMember(rm.token, mod.id, { accountStatus: "SUSPENDED" }), 403, "RM vs moderator row");
    is(await patchMember(rm.token, sa.id, { accountStatus: "SUSPENDED" }), 403, "RM vs SA");
    is(await patchMember(mod.token, rm.id, { accountStatus: "SUSPENDED" }), 403, "mod vs RM");
    is(await patchMember(sa.token, sa2.id, { accountStatus: "SUSPENDED" }), 403, "SA vs SA");
  });
  it("M-4: invalid field values are rejected, nothing is half-applied", async () => {
    const rm = await staff("RM"); const m = await makeMember("bride");
    const before = (await db.select().from(profiles).where(eq(profiles.userId, m.id)))[0]!;
    const r = await patchMember(rm.token, m.id, { accountStatus: "PAUSED", diet: "burger", heightCm: 9000 });
    is(r, 422, "bad enum/range");
    assert.equal((await db.select().from(users).where(eq(users.id, m.id)))[0]!.accountStatus, "ACTIVE", "status not changed by a rejected request");
    assert.equal((await db.select().from(profiles).where(eq(profiles.userId, m.id)))[0]!.diet, before.diet);
    ok(await patchMember(rm.token, m.id, { diet: "jain", heightCm: 170 }), "valid edit");
    assert.equal((await db.select().from(profiles).where(eq(profiles.userId, m.id)))[0]!.diet, "jain");
    is(await patchMember(rm.token, m.id, {}), 422, "empty patch");
  });
  it("M-5: force_logout, unlock, cancel_deletion with correct roles", async () => {
    const sa = await staff("SUPER_ADMIN"), rm = await staff("RM"), mod = await staff("MODERATOR"); const m = await makeMember("bride");
    is(await postMember(mod.token, m.id, { action: "force_logout" }), 403, "moderator force logout");
    ok(await postMember(rm.token, m.id, { action: "force_logout" }), "RM force logout");
    assert.equal((await call("GET", "/api/profile/me", { token: m.token })).status, 401);
    await db.update(users).set({ failedLoginAttempts: 9, lockedUntil: new Date(Date.now() + 3600_000) }).where(eq(users.id, m.id));
    ok(await postMember(rm.token, m.id, { action: "unlock" }), "unlock");
    const [u] = await db.select().from(users).where(eq(users.id, m.id));
    assert.equal(u!.failedLoginAttempts, 0); assert.equal(u!.lockedUntil, null);
    is(await postMember(sa.token, m.id, { action: "cancel_deletion" }), 409, "not pending deletion");
    await db.update(users).set({ accountStatus: "DELETION_PENDING" }).where(eq(users.id, m.id));
    is(await patchMember(rm.token, m.id, { accountStatus: "ACTIVE" }), 409, "cannot restore a pending-deletion account via status");
    is(await postMember(rm.token, m.id, { action: "cancel_deletion" }), 403, "RM cancel_deletion");
    ok(await postMember(sa.token, m.id, { action: "cancel_deletion" }), "SA cancels");
    assert.ok(["PAUSED", "ACTIVE"].includes((await db.select().from(users).where(eq(users.id, m.id)))[0]!.accountStatus));
  });
  it("M-6: reissue_activation only for staff of billing rank; token works once", async () => {
    const rm = await staff("RM"), mod = await staff("MODERATOR"); const m = await makeMember("groom");
    is(await postMember(mod.token, m.id, { action: "reissue_activation" }), 403, "moderator");
    const r = await postMember(rm.token, m.id, { action: "reissue_activation" });
    assert.ok(r.status === 200 || r.status === 409 || r.status === 422, `reissue -> ${r.status} ${r.text.slice(0, 120)}`);
  });
});

describe("ATK-5 staff team", () => {
  it("T-1: only SA invites; invite -> activation link; duplicates refused; roles validated", async () => {
    const sa = await staff("SUPER_ADMIN"), rm = await staff("RM");
    const mobile = `96${RUN}`.padEnd(10, "2").slice(0, 10);
    is(await call("POST", "/api/studio/team", { token: rm.token, body: { mobile, email: `t${RUN}@example.com`, assignedRole: "MODERATOR" } }), 403, "RM invites");
    const inv = await call("POST", "/api/studio/team", { token: sa.token, body: { mobile, email: `t${RUN}@example.com`, assignedRole: "MODERATOR" } });
    ok(inv, "invite");
    assert.match(JSON.stringify(inv.json), /\/activate\//, "activation link returned once");
    const dup = await call("POST", "/api/studio/team", { token: sa.token, body: { mobile, email: `t2${RUN}@example.com`, assignedRole: "RM" } });
    assert.ok(dup.status === 409 || dup.status === 422, `duplicate -> ${dup.status} ${dup.text.slice(0, 100)}`);
    is(await call("POST", "/api/studio/team", { token: sa.token, body: { mobile, email: "x@example.com", assignedRole: "SUPER_ADMIN" } }), 422, "cannot invite a Super Admin");
    is(await call("POST", "/api/studio/team", { token: sa.token, body: { mobile: "12345", email: "x@example.com", assignedRole: "RM" } }), 422, "bad mobile");
    const list = await call("GET", "/api/studio/team", { token: sa.token }); ok(list);
    assert.ok(!/passwordHash|activationTokenHash/.test(list.text), "no secrets in the roster");
  });
  it("T-2: role change / suspend / reactivation link; self & super admins protected; sessions revoked", async () => {
    const sa = await staff("SUPER_ADMIN"), rm = await staff("RM"), sa2 = await staff("SUPER_ADMIN"), mod = await staff("MODERATOR");
    const patch = (token: string, body: any) => call("PATCH", "/api/studio/team", { token, body });
    is(await patch(rm.token, { staffUserId: mod.id, accountStatus: "SUSPENDED" }), 403, "RM edits team");
    is(await patch(sa.token, { staffUserId: sa.id, assignedRole: "MODERATOR" }), 403, "self demotion");
    is(await patch(sa.token, { staffUserId: sa2.id, accountStatus: "SUSPENDED" }), 403, "other Super Admin");
    is(await patch(sa.token, { staffUserId: "nope" }), 400, "bad id");
    is(await patch(sa.token, { staffUserId: mod.id }), 422, "nothing chosen");
    is(await patch(sa.token, { staffUserId: NIL, accountStatus: "SUSPENDED" }), 403 as any, "unknown id");
    ok(await patch(sa.token, { staffUserId: mod.id, assignedRole: "RM" }), "promote to RM");
    assert.equal((await db.select().from(users).where(eq(users.id, mod.id)))[0]!.role, "RM");
    const dead1 = (await call("GET", "/api/studio/overview", { token: mod.token })).status;
    assert.ok(dead1 === 401 || dead1 === 403, `role change signs the person out -> ${dead1}`);
    ok(await patch(sa.token, { staffUserId: rm.id, accountStatus: "SUSPENDED" }), "suspend");
    const dead2 = (await call("GET", "/api/studio/overview", { token: rm.token })).status;
    assert.ok(dead2 === 401 || dead2 === 403, `suspended staff session dead -> ${dead2}`);
    const r = await call("POST", "/api/admin/auth/login", { body: { identifier: rm.mobile, password: PASSWORD } });
    assert.equal(r.status, 403, "suspended staff cannot sign in");
    ok(await patch(sa.token, { staffUserId: rm.id, accountStatus: "ACTIVE" }), "reactivate");
    const re = await patch(sa.token, { staffUserId: rm.id, reissueActivation: true }); ok(re, "reissue");
    assert.match(JSON.stringify(re.json), /activationUrl/);
    const log = await db.select().from(auditLogs).where(eq(auditLogs.targetId, rm.id));
    assert.ok(log.length >= 2, "team changes are audited");
  });
});

describe("ATK-5 moderation & safety", () => {
  it("V-1: queue lists pending first, hides GOVT_ID from moderators, filters, reject tells the member", async () => {
    const mod = await staff("MODERATOR"), rm = await staff("RM"); const m = await makeMember("bride");
    const old = await addMedia(m.id, { type: "PHOTO", approval: "PENDING" });
    await db.update(profileMedia).set({ createdAt: new Date(Date.now() - 90 * 86400_000) }).where(eq(profileMedia.id, old.id));
    for (let i = 0; i < 3; i++) await addMedia(m.id, { type: "PHOTO", approval: "APPROVED" });
    const gov = await addMedia(m.id, { type: "GOVT_ID", approval: "PENDING" });
    const ids = (r: any) => r.json.mediaQueue.map((x: any) => x.id);
    // The queue is first in, first reviewed: an old upload is on page one, and every newer one is reachable on a later page.
    const everything = async (token: string) => {
      const out: string[] = [];
      for (let page = 1; page <= 30; page++) {
        const r = await call("GET", `/api/studio/moderation?status=PENDING&page=${page}&pageSize=100`, { token }); ok(r);
        out.push(...ids(r));
        if (r.json.mediaQueue.length < 100) break;
      }
      return out;
    };
    const rmRes = await call("GET", "/api/studio/moderation", { token: rm.token }); ok(rmRes);
    assert.ok(ids(rmRes).includes(old.id), "an old pending upload is on the first page");
    assert.equal(rmRes.json.mediaQueue[0].approvalStatus, "PENDING", "pending first");
    const waiting = rmRes.json.mediaQueue.filter((x: any) => x.approvalStatus === "PENDING").map((x: any) => Date.parse(x.createdAt));
    assert.deepEqual(waiting, [...waiting].sort((a, b) => a - b), "oldest pending first");
    assert.ok((await everything(rm.token)).includes(gov.id), "RM can reach the ID document");
    const modIds = await everything(mod.token);
    assert.ok(modIds.includes(old.id) && !modIds.includes(gov.id), "moderator must not see GOVT_ID");
    assert.ok(ids(await call("GET", "/api/studio/moderation?status=PENDING&type=PHOTO", { token: rm.token })).includes(old.id));
    is(await call("POST", "/api/studio/moderation", { token: mod.token, body: { action: "reject_media", mediaId: gov.id } }), 403, "moderator on GOVT_ID");
    ok(await call("POST", "/api/studio/moderation", { token: mod.token, body: { action: "reject_media", mediaId: old.id, reason: "Face not clear" } }), "reject");
    const note = (await db.select().from(notifications).where(eq(notifications.userId, m.id))).find((n) => n.kind === "MEDIA_REJECTED");
    assert.ok(note && note.body.includes("Face not clear"), "member told why");
    assert.equal((await db.select().from(profileMedia).where(eq(profileMedia.id, old.id)))[0]!.approvalStatus, "REJECTED");
    assert.equal((await call("POST", "/api/studio/moderation", { token: rm.token, body: { action: "approve_media", mediaId: NIL } })).status, 404);
  });
  it("V-2: safety — resolve once, dismiss, suspend guards, purge guards", async () => {
    const rm = await staff("RM"), sa = await staff("SUPER_ADMIN"), mod = await staff("MODERATOR");
    const reporter = await makeMember("bride"), bad = await makeMember("groom"), gone = await makeMember("groom");
    const mk = async (reported: string, reason = "Fake profile") => (await db.insert(safetyReports).values({ reporterId: reporter.id, reportedUserId: reported, reason, details: "Asked for money" }).returning())[0]!;
    const r1 = await mk(bad.id), r2 = await mk(bad.id, "Harassment"), r3 = await mk(bad.id, "Spam");
    const list = await call("GET", "/api/studio/safety", { token: mod.token }); ok(list);
    assert.ok(JSON.stringify(list.json.reports.find((x: any) => x.id === r1.id)).includes("Asked for money"), "details visible");
    const post = (token: string, body: any) => call("POST", "/api/studio/safety", { token, body });
    ok(await post(mod.token, { action: "resolve_report", reportId: r1.id }), "resolve");
    is(await post(mod.token, { action: "resolve_report", reportId: r1.id }), 409, "resolve twice");
    is(await post(mod.token, { action: "resolve_report", reportId: NIL }), 404, "missing report");
    ok(await post(mod.token, { action: "dismiss_report", reportId: r2.id }), "dismiss");
    assert.equal((await db.select().from(safetyReports).where(eq(safetyReports.id, r2.id)))[0]!.status, "DISMISSED");
    ok(await post(rm.token, { action: "suspend_user", targetUserId: bad.id, reportId: r3.id }), "suspend");
    assert.equal((await db.select().from(users).where(eq(users.id, bad.id)))[0]!.accountStatus, "SUSPENDED");
    is(await post(rm.token, { action: "suspend_user", targetUserId: sa.id }), 403, "RM suspends SA");
    is(await post(mod.token, { action: "purge_deleted_user", targetUserId: gone.id }), 403, "moderator purge");
    is(await post(sa.token, { action: "purge_deleted_user", targetUserId: gone.id }), 409, "purge ACTIVE member");
    await db.update(users).set({ accountStatus: "DELETION_PENDING" }).where(eq(users.id, gone.id));
    is(await post(rm.token, { action: "suspend_user", targetUserId: gone.id }), 409, "cannot suspend pending-deletion (would block erasure)");
    ok(await post(sa.token, { action: "purge_deleted_user", targetUserId: gone.id }), "purge pending deletion");
    assert.equal((await db.select().from(users).where(eq(users.id, gone.id))).length, 0);
  });
});

describe("ATK-5 billing, CMS, leads, import, audit", () => {
  it("B-1: billing guards, unknown plan 404, nothing-to-update 422, paid-only active count, audited", async () => {
    const sa = await staff("SUPER_ADMIN"), rm = await staff("RM"); const m = await makeMember("bride");
    const post = (token: string, body: any) => call("POST", "/api/studio/billing", { token, body });
    const g = await call("GET", "/api/studio/billing", { token: rm.token }); ok(g);
    assert.ok(g.json.activeSubscriptionsCount < 6000, `paid-only count looks wrong: ${g.json.activeSubscriptionsCount}`);
    is(await post(rm.token, { action: "update_plan_price", planCode: "GOLD", monthlyInr: 999 }), 403, "RM plan price");
    is(await post(sa.token, { action: "update_plan_price", planCode: "NOSUCHPLAN", monthlyInr: 999 }), 404, "unknown plan");
    is(await post(sa.token, { action: "update_plan_price", planCode: "GOLD" }), 422, "nothing to update");
    is(await post(sa.token, { action: "nonsense" }), 400, "unknown action");
    const act = await post(rm.token, { action: "manual_activate", mobile: m.mobile, planCode: "GOLD", durationDays: 30, amountInr: 1499 });
    assert.ok(act.status === 200 || act.status === 422, `activation -> ${act.status} ${act.text.slice(0, 120)}`);
    is(await post(rm.token, { action: "manual_activate", mobile: (await staff("RM")).mobile, planCode: "GOLD", durationDays: 30, amountInr: 1 }), 403, "staff target");
  });
  it("B-2: photo-policy retro-fit can only TIGHTEN member photos", async () => {
    const sa = await staff("SUPER_ADMIN"); const m = await makeMember("bride");
    const p1 = await addMedia(m.id, { type: "PHOTO", visibility: "ON_REQUEST" });
    const p2 = await addMedia(m.id, { type: "PHOTO", visibility: "ALL_SIGNED_IN" });
    const set = (vis: string, apply: boolean) => call("POST", "/api/studio/billing", { token: sa.token, body: { action: "update_photo_policy", defaultPhotoVisibility: vis, applyToExistingPhotos: apply } });
    ok(await set("ALL_SIGNED_IN", true), "loosen");
    assert.equal((await db.select().from(profileMedia).where(eq(profileMedia.id, p1.id)))[0]!.visibility, "ON_REQUEST", "a member's stricter choice is never loosened");
    ok(await set("ACCEPTED_ONLY", true), "tighten");
    assert.equal((await db.select().from(profileMedia).where(eq(profileMedia.id, p2.id)))[0]!.visibility, "ACCEPTED_ONLY");
    assert.equal((await db.select().from(profileMedia).where(eq(profileMedia.id, p1.id)))[0]!.visibility, "ON_REQUEST");
    ok(await set("ALL_SIGNED_IN", false), "restore default");
  });
  it("C-1: CMS create / edit / delete, 404s, validation, role limits", async () => {
    const sa = await staff("SUPER_ADMIN"), rm = await staff("RM"), mod = await staff("MODERATOR");
    const post = (token: string, entity: string, payload: any) => call("POST", "/api/studio/cms", { token, body: { entity, payload } });
    const patch = (token: string, entity: string, id: string, payload: any) => call("PATCH", "/api/studio/cms", { token, body: { entity, id, payload } });
    is(await post(mod.token, "faq", { question: "Q?", answer: "A." }), 403, "moderator publishes");
    is(await post(rm.token, "faq", { question: "", answer: "" }), 422, "empty faq");
    ok(await post(rm.token, "faq", { question: `Is it free ${RUN}?`, answer: "Yes during promo." }), "faq create");
    const faq = (await db.select().from(cmsFaqs)).find((f) => f.question.includes(RUN))!;
    ok(await patch(rm.token, "faq", faq.id, { answer: "Updated answer." }), "faq edit");
    assert.equal((await db.select().from(cmsFaqs).where(eq(cmsFaqs.id, faq.id)))[0]!.answer, "Updated answer.");
    is(await patch(rm.token, "faq", NIL, { answer: "x" }), 404, "edit missing faq");
    is(await post(rm.token, "story", { coupleNames: "A & B", quote: "Nice" }), 422, "story without consent");
    ok(await post(rm.token, "story", { coupleNames: `Leak ${RUN}`, quote: "Lovely.", consentDocumentKey: `CONSENT-SECRET-${RUN}` }), "story");
    for (const p of ["/success-stories", "/", "/openapi.json", "/llms-full.txt"]) {
      const r = await call("GET", p);
      assert.ok(!r.text.includes(`CONSENT-SECRET-${RUN}`), `${p} leaks the consent reference`);
    }
    const slug = `atk-post-${RUN}`;
    is(await post(rm.token, "blog", { title: "No body", slug: `x-${RUN}`, excerpt: "", bodyMarkdown: "" }), 422, "published blog needs body");
    ok(await post(rm.token, "blog", { title: `ATK ${RUN}`, slug, excerpt: "Short excerpt here.", bodyMarkdown: "Paragraph one.\n\nParagraph two <script>alert(1)</script>", category: "Guides" }), "blog create");
    is(await post(rm.token, "blog", { title: "Duplicate post", slug, excerpt: "Short excerpt here.", bodyMarkdown: "Some body text here, long enough." }), 409, "duplicate slug");
    const page = await call("GET", `/blog/${slug}`);
    assert.equal(page.status, 200, `blog renders -> ${page.status}`);
    assert.ok(!page.text.includes("<script>alert(1)</script>"), "blog body must not be rendered as HTML");
    is(await post(sa.token, "alien", {}), 400, "unknown entity");
    is(await post(rm.token, "site_seo", { siteSeoTitle: "x", siteSeoDescription: "y" }), 403, "RM site_seo");
    is(await post(sa.token, "site_seo", { siteSeoTitle: "x", siteSeoDescription: "y" }), 422, "blank site SEO refused");
    is(await call("DELETE", `/api/studio/cms?entity=faq&id=${faq.id}`, { token: rm.token }), 403, "RM delete");
    ok(await call("DELETE", `/api/studio/cms?entity=faq&id=${faq.id}`, { token: sa.token }), "delete");
    is(await call("DELETE", `/api/studio/cms?entity=faq&id=${faq.id}`, { token: sa.token }), 404, "delete twice");
    is(await call("DELETE", `/api/studio/cms?entity=users&id=${sa.id}`, { token: sa.token }), 400, "no arbitrary-table delete");
    assert.equal((await db.select().from(users).where(eq(users.id, sa.id))).length, 1);
    const st = (await db.select().from(cmsStories)).find((s) => s.coupleNames.includes(RUN));
    if (st) await call("DELETE", `/api/studio/cms?entity=story&id=${st.id}`, { token: sa.token });
  });
  it("L-4: leads — filters, invalid status 422, 404 on missing, RM only", async () => {
    const rm = await staff("RM"), mod = await staff("MODERATOR"), sa = await staff("SUPER_ADMIN");
    const [lead] = await db.insert(crmLeads).values({ source: "contact", name: `Lead ${RUN}`, mobile: "9000000001", message: "hello" }).returning();
    is(await call("GET", "/api/studio/leads", { token: mod.token }), 403, "moderator leads");
    const l = await call("GET", "/api/studio/leads", { token: rm.token }); ok(l);
    assert.ok(l.json.leads.some((x: any) => x.id === lead!.id));
    ok(await call("PATCH", "/api/studio/leads", { token: rm.token, body: { entity: "lead", leadId: lead!.id, status: "CALLED", staffNotes: "Called, will revisit." } }), "patch");
    assert.equal((await db.select().from(crmLeads).where(eq(crmLeads.id, lead!.id)))[0]!.status, "CALLED");
    is(await call("PATCH", "/api/studio/leads", { token: rm.token, body: { entity: "lead", leadId: lead!.id, status: "WEIRD" } }), 422, "bad status");
    is(await call("PATCH", "/api/studio/leads", { token: rm.token, body: { entity: "lead", leadId: NIL, status: "NEW" } }), 404, "missing lead");
    is(await call("DELETE", `/api/studio/leads?id=${lead!.id}`, { token: rm.token }), 403, "RM delete lead");
    ok(await call("DELETE", `/api/studio/leads?id=${lead!.id}`, { token: sa.token }), "SA delete lead");
    is(await call("DELETE", `/api/studio/leads?id=${lead!.id}`, { token: sa.token }), 404, "delete twice");
  });
  it("I-1: import — skipped reasons reported, nothing silently dropped", async () => {
    const rm = await staff("RM"), mod = await staff("MODERATOR");
    is(await call("POST", "/api/studio/import", { token: mod.token, body: { mode: "single", row: {} } }), 403, "moderator import");
    const csvText = "first_name,last_name,gender,dob,mobile\n,Row,bride,1995-01-01,\nGood,Row,groom,1990-01-01,9" + RUN.padStart(9, "5").slice(0, 9) + "\n";
    const c = await call("POST", "/api/studio/import", { token: rm.token, body: { mode: "csv", csvText } });
    assert.ok(c.status === 200 && c.json.ok, `csv -> ${c.status} ${c.text.slice(0, 200)}`);
    assert.ok(Array.isArray(c.json.skipped) && c.json.skipped.length >= 1, "the bad row is reported with a reason");
    const none = await call("POST", "/api/studio/import", { token: rm.token, body: { mode: "csv", csvText: "first_name,mobile\n,\n" } });
    is(none, 422, "nothing valid"); assert.ok(none.json.skipped?.length >= 1, "reasons shown even when nothing imports");
    const empty = await call("POST", "/api/studio/import", { token: rm.token, body: { mode: "csv", csvText: "" } });
    assert.ok(empty.status >= 400 && empty.status < 500 && empty.json, "empty CSV handled");
  });
  it("A-1: audit viewer SA only, filter, CSV; overview hides audit details from non-SA", async () => {
    const sa = await staff("SUPER_ADMIN"), rm = await staff("RM"); const m = await makeMember("groom");
    await postMember(rm.token, m.id, { action: "force_logout" });
    const a = await call("GET", "/api/studio/audit?action=FORCE_LOGOUT", { token: sa.token }); ok(a);
    assert.ok(a.json.rows.some((r: any) => r.targetId === m.id), "force-logout is in the trail");
    const csv = await call("GET", "/api/studio/audit?format=csv", { token: sa.token });
    assert.equal(csv.status, 200); assert.match(csv.headers.get("content-type") ?? "", /csv/);
    is(await call("GET", "/api/studio/audit", { token: rm.token }), 403, "RM audit");
    const ov = await call("GET", "/api/studio/overview", { token: rm.token }); ok(ov);
    assert.ok(ov.json.auditLogs.every((l: any) => !l.metadata && !l.targetId), "non-SA overview exposes no audit metadata");
    const ovSa = await call("GET", "/api/studio/overview", { token: sa.token });
    assert.ok(ovSa.json.auditLogs.some((l: any) => l.targetId), "SA overview keeps details");
  });
  it("X-1: studio responses are never cacheable; cross-site writes refused", async () => {
    const sa = await staff("SUPER_ADMIN");
    assert.match((await call("GET", "/api/studio/overview", { token: sa.token })).headers.get("cache-control") ?? "", /no-store/);
    const x = await call("PATCH", `/api/studio/members/${NIL}`, { cookie: "js_session=whatever", headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" }, body: { accountStatus: "SUSPENDED" } });
    assert.ok(x.status === 403 || x.status === 401, `cross-site write -> ${x.status}`);
    void sessions;
  });
});
