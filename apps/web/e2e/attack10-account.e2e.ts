/**
 * BATTERY 10: changing a password while signed in, choosing the main photo, unblocking, and default matches.
 * Each test asserts the CORRECT outcome. Needs a production-mode server (BASE_URL, default :3102).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { and, eq, inArray } from "drizzle-orm";
import { partnerPreferences, profileMedia, profiles, sessions, userBlocks, users } from "@justshadi/db";
import { addMedia, block, call, db, makeDelegate, makeMember, staff, PASSWORD } from "./atk-lib.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3102";
// A delegate acts for the member only when the request names them in x-acting-as.
const as = (primaryId?: string): Record<string, string> => (primaryId ? { "x-acting-as": primaryId } : {});
const me = (token: string | undefined, body: unknown, actingAs?: string) =>
  call("PATCH", "/api/profile/me", { base: BASE, body, token, headers: as(actingAs) });
const login = (mobile: string, password: string) =>
  call("POST", "/api/auth/login", { base: BASE, headers: { "x-client-type": "mobile" }, body: { identifier: mobile, password } });
const NEW_PASSWORD = "Fresh-Marigold-4821";

describe("changing a password", () => {
  it("needs the current password, rejects weak ones, and signs other devices out", async () => {
    const m = await makeMember("bride");
    const other = (await login(m.mobile, PASSWORD)).json.sessionToken as string;

    assert.equal((await me(m.token, { action: "change_password", newPassword: NEW_PASSWORD })).status, 403);
    assert.equal((await me(m.token, { action: "change_password", currentPassword: "Wrong-password-1", newPassword: NEW_PASSWORD })).status, 403);
    assert.equal((await me(m.token, { action: "change_password", currentPassword: PASSWORD, newPassword: "12345678" })).status, 422);
    assert.equal((await me(undefined, { action: "change_password", currentPassword: PASSWORD, newPassword: NEW_PASSWORD })).status, 401);

    const ok = await me(m.token, { action: "change_password", currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    assert.equal(ok.status, 200, ok.text.slice(0, 200));
    assert.equal((await login(m.mobile, PASSWORD)).status, 401, "the old password still works");
    assert.equal((await login(m.mobile, NEW_PASSWORD)).status, 200);
    assert.equal((await call("GET", "/api/profile/me", { base: BASE, token: other })).status, 401, "another device stayed signed in");
    assert.equal((await call("GET", "/api/profile/me", { base: BASE, token: m.token })).status, 200, "this device was signed out");
  });

  it("an account without a password can set one only just after signing in", async () => {
    const m = await makeMember("bride");
    await db.update(users).set({ passwordHash: null }).where(eq(users.id, m.id));
    await db.update(sessions).set({ createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) }).where(eq(sessions.userId, m.id));
    const stale = await me(m.token, { action: "change_password", newPassword: NEW_PASSWORD });
    assert.equal(stale.status, 401);
    assert.equal(stale.json.code, "REAUTH_REQUIRED");
    await db.update(sessions).set({ createdAt: new Date() }).where(eq(sessions.userId, m.id));
    assert.equal((await me(m.token, { action: "change_password", newPassword: NEW_PASSWORD })).status, 200);
  });

  it("neither a family delegate nor staff can use it", async () => {
    const owner = await makeMember("bride");
    const delegate = await makeDelegate(owner.id, { canShortlist: true, canChat: true, canRespondInterest: true });
    const attempt = { action: "change_password", currentPassword: PASSWORD, newPassword: NEW_PASSWORD };
    const r = await me(delegate.token, attempt, owner.id);
    assert.equal(r.status, 403, r.text.slice(0, 200));
    assert.equal((await login(owner.mobile, PASSWORD)).status, 200, "the owner's password changed");
    const rm = await staff("RM");
    assert.equal((await me(rm.token, attempt)).status, 403);
  });
});

describe("choosing the main photo", () => {
  const primaries = async (userId: string) =>
    (await db.select().from(profileMedia).where(and(eq(profileMedia.userId, userId), eq(profileMedia.isPrimary, true)))).map((r) => r.id);

  it("leaves exactly one main photo, and only an approved one of your own", async () => {
    const m = await makeMember("bride"), stranger = await makeMember("groom");
    const first = await addMedia(m.id), second = await addMedia(m.id), pending = await addMedia(m.id, { approval: "PENDING" });
    const id = await addMedia(m.id, { type: "GOVT_ID" }), theirs = await addMedia(stranger.id);
    for (const media of [first, second]) {
      assert.equal((await me(m.token, { action: "set_primary_photo", mediaId: media.id })).status, 200);
      assert.deepEqual(await primaries(m.id), [media.id]);
    }
    assert.equal((await me(m.token, { action: "set_primary_photo", mediaId: pending.id })).status, 409);
    for (const bad of [theirs.id, id.id]) assert.equal((await me(m.token, { action: "set_primary_photo", mediaId: bad })).status, 404);
    assert.equal((await me(m.token, { action: "set_primary_photo", mediaId: "nonsense" })).status, 400);
    assert.deepEqual(await primaries(m.id), [second.id]);
    assert.deepEqual(await primaries(stranger.id), []);
  });
});

describe("unblocking", () => {
  const list = (token?: string, actingAs?: string) => call("GET", "/api/app/safety", { base: BASE, token, headers: as(actingAs) });
  const unblock = (token: string | undefined, targetId: string, actingAs?: string) =>
    call("DELETE", `/api/app/safety?targetId=${targetId}`, { base: BASE, token, headers: as(actingAs) });

  it("lists only your own blocks with masked surnames, and removes only your own", async () => {
    const a = await makeMember("bride"), b = await makeMember("groom"), c = await makeMember("groom");
    await block(a.id, b.id);
    await block(c.id, a.id);

    const mine = await list(a.token);
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.json.blocked.map((x: { id: string }) => x.id), [b.id]);
    assert.match(mine.json.blocked[0].name, /^Rohan [A-Z]\.$/);
    assert.equal((await list(b.token)).json.blocked.length, 0);

    // The person who was blocked cannot lift the block, and nobody can lift someone else's.
    assert.equal((await unblock(b.token, a.id)).status, 404);
    assert.equal((await unblock(a.token, c.id)).status, 404);
    assert.equal((await unblock(undefined, b.id)).status, 401);
    assert.equal((await unblock(a.token, "nonsense")).status, 400);
    assert.equal((await unblock(a.token, b.id)).status, 200);
    const left = await db.select().from(userBlocks).where(eq(userBlocks.blockedId, a.id));
    assert.equal(left.length, 1, "someone else's block was removed");
  });

  it("is closed to family delegates", async () => {
    const owner = await makeMember("bride"), other = await makeMember("groom");
    await block(owner.id, other.id);
    const delegate = await makeDelegate(owner.id, { canShortlist: true, canChat: true, canRespondInterest: true });
    assert.equal((await list(delegate.token, owner.id)).status, 403);
    assert.equal((await unblock(delegate.token, other.id, owner.id)).status, 403);
  });
});

describe("who a member is shown by default", () => {
  const genders = (r: Awaited<ReturnType<typeof call>>) => new Set((r.json.profiles as { gender: string }[]).map((p) => p.gender));
  const profiles = (token: string | undefined, query = "", actingAs?: string) =>
    call("GET", `/api/profiles?limit=12${query}`, { base: BASE, token, headers: as(actingAs) });

  it("shows prospective matches, unless the member asks for everyone", async () => {
    const groom = await makeMember("groom"), bride = await makeMember("bride");
    assert.deepEqual([...genders(await profiles(groom.token))], ["bride"]);
    assert.deepEqual([...genders(await profiles(bride.token))], ["groom"]);
    assert.deepEqual([...genders(await profiles(groom.token, "&g=groom"))], ["groom"]);
  });

  it("follows the member a delegate is acting for", async () => {
    const owner = await makeMember("bride");
    const delegate = await makeDelegate(owner.id, { canShortlist: true, canChat: true, canRespondInterest: true });
    assert.deepEqual([...genders(await profiles(delegate.token, "", owner.id))], ["groom"]);
  });
});

describe("Must-Have rules in discovery", () => {
  it("leaves out a same-gotra match by default, but not when the member browses everyone", async () => {
    const groom = await makeMember("groom"), bride = await makeMember("bride");
    const city = `gotracity${Date.now()}`;
    await db.update(profiles).set({ ownGotra: "Zzgotra" }).where(inArray(profiles.userId, [groom.id, bride.id]));
    await db.update(profiles).set({ citySlug: city }).where(eq(profiles.userId, bride.id));
    await db.update(partnerPreferences).set({ strictDealbreakers: ["exclude_same_gotra"] }).where(eq(partnerPreferences.userId, groom.id));
    assert.equal((await me(bride.token, { action: "pause_toggle", isPaused: false })).status, 200); // refreshes the cached directory
    const count = async (query: string) => {
      const r = await call("GET", `/api/profiles?city=${city}${query}`, { base: BASE, token: groom.token });
      assert.equal(r.status, 200, r.text);
      return (r.json.profiles as unknown[]).length;
    };
    // The directory is cached for a few seconds, so wait until the new profile is listed before judging.
    for (let i = 0; i < 16 && (await count("&g=all")) === 0; i++) await new Promise((r) => setTimeout(r, 5000));
    assert.equal(await count("&g=all"), 1, "control: browsing everyone should still list her");
    assert.equal(await count(""), 0, "same-gotra profile was recommended");
  });
});
