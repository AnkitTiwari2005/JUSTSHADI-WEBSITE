/**
 * BATTERY 9: the biodata intake queue, maker-checker approval, and re-sent interests.
 * Each test asserts the CORRECT outcome. Needs a production-mode server (BASE_URL, default :3102).
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import { biodataIntakeItems, mediaBlobs, platformSettings, profiles, users } from "@justshadi/db";
import { call, db, makeMember, staff, PASSWORD } from "./atk-lib.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3102";
const get = (path: string, token?: string) => call("GET", path, { base: BASE, token });
const post = (path: string, body: unknown, token?: string) => call("POST", path, { base: BASE, body, token });
const patch = (path: string, body: unknown, token?: string) => call("PATCH", path, { base: BASE, body, token });
const queue = (token: string, body: unknown) => post("/api/studio/intake-queue", body, token);

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC";
const photo = (chars?: number) => ({ mimeType: "image/png", dataBase64: chars ? "A".repeat(chars) : PNG });

const newMobile = () => `8${String(crypto.randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
const row = (mobile = newMobile(), extra: Record<string, unknown> = {}) => ({
  firstName: "Queue", lastName: "Candidate", gender: "bride", dob: "1996-05-05", mobile, communitySlug: "agarwal", citySlug: "delhi", ...extra,
});
const importRow = (token: string, r: unknown, queueItemId?: string) => post("/api/studio/import", { mode: "single", row: r, queueItemId }, token);

async function enqueue(token: string, item: Record<string, unknown> = {}) {
  const r = await queue(token, { action: "enqueue", items: [{ candidateName: "Queue Candidate", filename: "a.pdf", photos: [photo()], ...item }] });
  assert.equal(r.status, 200, r.text.slice(0, 200));
  return r.json.created[0].id as string;
}
const item = async (id: string) => (await db.select().from(biodataIntakeItems).where(eq(biodataIntakeItems.id, id)))[0]!;
const blobCount = async (keys: string[]) => (keys.length ? (await db.select().from(mediaBlobs).where(inArray(mediaBlobs.mediaKey, keys))).length : 0);

async function withSetting<T>(patchSet: Record<string, unknown>, fn: () => Promise<T>): Promise<T> {
  const [before] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1));
  await db.update(platformSettings).set(patchSet).where(eq(platformSettings.id, 1));
  try {
    return await fn();
  } finally {
    await db.update(platformSettings).set({ pricingMode: before!.pricingMode, deskConfig: before!.deskConfig }).where(eq(platformSettings.id, 1));
  }
}
const secondCheck = <T>(fn: () => Promise<T>) => withSetting({ deskConfig: { intakeSecondCheck: true } }, fn);

describe("ATK-9 maker-checker is enforced by the server", () => {
  it("an operator cannot create a profile without a second person, by any route", async () => {
    const maker = await staff("RM"), checker = await staff("RM");
    await secondCheck(async () => {
      const id = await enqueue(maker.token);
      const mobile = newMobile();
      assert.equal((await importRow(maker.token, row(mobile))).status, 403, "direct import skipped the second check");
      assert.equal((await importRow(maker.token, row(mobile), id)).status, 403, "unchecked queue item was imported");
      assert.equal((await post("/api/studio/import", { mode: "csv", csvText: `first_name,gender,mobile,dob\nA,bride,${mobile},1996-05-05` }, maker.token)).status, 403, "CSV skipped the second check");

      assert.equal((await queue(maker.token, { action: "submit_second_check", itemId: id })).status, 200);
      assert.equal((await importRow(maker.token, row(mobile), id)).status, 403, "the first checker approved their own item");
      assert.equal((await db.select().from(users).where(eq(users.phoneE164, mobile))).length, 0, "an account was created anyway");

      const ok = await importRow(checker.token, row(mobile), id);
      assert.equal(ok.status, 200, ok.text.slice(0, 200));
      const after = await item(id);
      assert.equal(after.status, "APPROVED");
      assert.equal(after.approvedUserId, ok.json.createdLinks[0].userId);
    });
  });

  it("two operators cannot turn one queue item into two accounts", async () => {
    const a = await staff("RM"), b = await staff("RM");
    const id = await enqueue(a.token);
    const [one, two] = await Promise.all([importRow(a.token, row(), id), importRow(b.token, row(), id)]);
    assert.deepEqual([one.status, two.status].sort(), [200, 409], `${one.text.slice(0, 150)} | ${two.text.slice(0, 150)}`);
  });

  it("a failed import leaves the item open", async () => {
    const rm = await staff("RM");
    const id = await enqueue(rm.token);
    const r = await importRow(rm.token, row(rm.mobile), id);
    assert.notEqual(r.json?.importedCount, 1);
    assert.notEqual((await item(id)).status, "APPROVED");
  });

  it("finished items cannot be edited, re-opened or rejected", async () => {
    const rm = await staff("RM");
    const id = await enqueue(rm.token);
    assert.equal((await importRow(rm.token, row(), id)).status, 200);
    for (const action of ["save_draft", "submit_second_check", "reject_item"]) {
      assert.equal((await queue(rm.token, { action, itemId: id, candidateName: "Changed" })).status, 409, action);
    }
    assert.equal((await item(id)).status, "APPROVED");
  });
});

describe("ATK-9 queue photos are not silently lost", () => {
  it("a photo too large to store is refused out loud, and existing photos stay", async () => {
    const rm = await staff("RM");
    const big = await queue(rm.token, { action: "enqueue", items: [{ candidateName: "Big", photos: [photo(), photo(2_000_000)] }] });
    assert.equal(big.status, 422, "oversized photo was dropped without a word");

    const id = await enqueue(rm.token);
    const keys = (await item(id)).photoKeys;
    assert.equal((await queue(rm.token, { action: "save_draft", itemId: id, photos: [photo(2_000_000)] })).status, 422);
    assert.deepEqual((await item(id)).photoKeys, keys);
    assert.equal(await blobCount(keys), 1);
  });

  it("accepts a scan-sized photo of about 900 KB", async () => {
    const rm = await staff("RM");
    const id = await enqueue(rm.token, { photos: [photo(1_230_000)] });
    assert.equal((await item(id)).photoCount, 1);
  });

  it("keeps photos until the desk confirms every one reached the profile", async () => {
    const rm = await staff("RM");
    const id = await enqueue(rm.token);
    const keys = (await item(id)).photoKeys;
    assert.equal((await queue(rm.token, { action: "mark_approved", itemId: id })).status, 409, "approved without an account");
    assert.equal((await importRow(rm.token, row(), id)).status, 200);
    assert.equal(await blobCount(keys), 1, "photos were discarded before upload");
    assert.equal((await queue(rm.token, { action: "mark_approved", itemId: id })).status, 200);
    assert.equal(await blobCount(keys), 0);
  });

  it("does not turn an under-age biodata into an 18 year old", async () => {
    const rm = await staff("RM");
    const id = await enqueue(rm.token, { age: 15 });
    assert.equal((await item(id)).age, 15);
  });
});

describe("ATK-9 the queue is covered by erasure and export", () => {
  it("erasing an account removes its biodata record, text and photos", async () => {
    const rm = await staff("RM");
    const tag = `Zq${crypto.randomBytes(4).toString("hex")}`;
    const mobile = newMobile();
    const draftPayload = { coreForm: { firstName: tag, mobile }, staffNotes: `${tag}notes` };
    const id = await enqueue(rm.token, { candidateName: `${tag} Person`, mobile, rawText: `${tag}raw ${mobile}`, draftPayload });
    const unimported = await enqueue(rm.token, { candidateName: `${tag} Second copy`, mobile: `+91 ${mobile}`, rawText: `${tag}copy` });
    const keys = [...(await item(id)).photoKeys, ...(await item(unimported)).photoKeys];
    const created = await importRow(rm.token, row(mobile), id);
    assert.equal(created.status, 200, created.text.slice(0, 200));
    const userId = created.json.createdLinks[0].userId as string;

    const { hashPasswordAsync } = await import("@justshadi/db");
    await db.update(users).set({ passwordHash: await hashPasswordAsync(PASSWORD), phoneVerifiedAt: new Date() }).where(eq(users.id, userId));
    const login = await call("POST", "/api/auth/login", { base: BASE, headers: { "x-client-type": "mobile" }, body: { identifier: mobile, password: PASSWORD } });
    const token = login.json.sessionToken as string;

    const exported = await get("/api/profile/export", token);
    assert.match(exported.text, new RegExp(`${tag}raw`), "uploaded biodata missing from export");
    assert.doesNotMatch(exported.text, new RegExp(`${tag}notes`), "staff notes must stay internal");

    const del = await patch("/api/profile/me", { action: "delete_account", confirmDelete: "DELETE" }, token);
    assert.equal(del.status, 200, del.text.slice(0, 200));
    const left = (await db.execute(sql`select count(*)::int as n from biodata_intake_items t where t::text ilike ${"%" + tag + "%"}`)) as unknown as Array<{ n: number }>;
    assert.equal(left[0]!.n, 0, "biodata survived erasure");
    assert.equal(await blobCount(keys), 0, "biodata photos survived erasure");
  });
});

describe("ATK-9 re-sent interests are limited", () => {
  const send = (token: string, targetId: string) => post("/api/app/interests", { targetId, message: "hi" }, token);
  const respond = (token: string, interestId: string, status: string) => patch("/api/app/interests", { interestId, status }, token);

  it("withdraw and re-send cannot be looped to pester one person", async () => {
    const s = await makeMember("groom"), r = await makeMember("bride");
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await send(s.token, r.id);
      statuses.push(res.status);
      if (res.status === 200) assert.equal((await respond(s.token, res.json.interest.id, "WITHDRAWN")).status, 200);
    }
    assert.deepEqual(statuses, [200, 200, 200, 429, 429]);
  });

  it("every send counts against the monthly allowance", async () => {
    await withSetting({ pricingMode: "PAID_ACTIVE" }, async () => {
      const s = await makeMember("groom");
      const targets = [await makeMember("bride"), await makeMember("bride"), await makeMember("bride")];
      let sent = 0, last = 200;
      for (let round = 0; round < 3 && last !== 402; round++) {
        for (const t of targets) {
          const res = await send(s.token, t.id);
          last = res.status;
          if (res.status !== 200) break;
          sent++;
          await respond(s.token, res.json.interest.id, "WITHDRAWN");
        }
      }
      const [used] = (await db.execute(sql`select monthly_interest_limit as n from membership_plans where code = 'FREE'`)) as unknown as Array<{ n: number }>;
      assert.equal(last, 402);
      assert.equal(sent, used!.n);
    });
  });

  it("undoing a swipe gives the send back", async () => {
    const s = await makeMember("groom"), r = await makeMember("bride");
    for (let i = 0; i < 5; i++) {
      const like = await post("/api/app/swipe", { targetId: r.id, action: "RIGHT_LIKE" }, s.token);
      assert.equal(like.json.interestSent, true, like.text.slice(0, 200));
      assert.equal((await post("/api/app/swipe/undo", {}, s.token)).status, 200);
    }
  });
});

describe("ATK-9 staff edits", () => {
  it("rejects an impossible birth time", async () => {
    const rm = await staff("RM"), m = await makeMember("bride");
    for (const birthTime of ["99:99", "soon"]) assert.equal((await patch(`/api/studio/members/${m.id}`, { birthTime }, rm.token)).status, 422, birthTime);
    assert.equal((await patch(`/api/studio/members/${m.id}`, { birthTime: "06:45" }, rm.token)).status, 200);
    assert.equal((await db.select().from(profiles).where(eq(profiles.userId, m.id)))[0]!.birthTime, "06:45");
  });

  it("a moderator cannot change date of birth or gender, but can still save other fields", async () => {
    const mod = await staff("MODERATOR"), rm = await staff("RM"), m = await makeMember("bride");
    const url = `/api/studio/members/${m.id}`;
    const stored = (await db.select().from(profiles).where(eq(profiles.userId, m.id)))[0]!;
    for (const change of [{ dob: "1990-01-01" }, { gender: "groom" }]) {
      assert.equal((await patch(url, change, mod.token)).status, 403, JSON.stringify(change));
    }
    // The editor sends the unchanged values along with every save.
    assert.equal((await patch(url, { dob: stored.dob, gender: stored.gender, firstName: "Renamed" }, mod.token)).status, 200);
    assert.equal((await patch(url, { dob: "1990-01-01" }, rm.token)).status, 200);
  });

  it("a moderator cannot use the verification filter to learn who sent an identity document", async () => {
    const mod = await staff("MODERATOR"), m = await makeMember("bride");
    const [u] = await db.select().from(users).where(eq(users.id, m.id));
    const listed = async () => (await get(`/api/studio/moderation?shield=id_uploaded&q=${u!.memberCode}`, mod.token)).json.profiles.length;
    assert.equal(await listed(), 1, "the filter narrowed the list by who holds an identity document");
  });
});
