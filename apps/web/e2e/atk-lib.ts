import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import {
  createDb, hashPasswordAsync, users, profiles, partnerPreferences, subscriptions, ensureReferenceData,
} from "@justshadi/db";

export const A = process.env.BASE_URL ?? "http://localhost:3100";
export const B = process.env.BASE_URL_B ?? "http://localhost:3101";
export const db = createDb();
export const RUN = Date.now().toString().slice(-6);
export const PASSWORD = "StrongPassword123!";

let ipSeq = Math.floor(Math.random() * 20000);
export const nextIp = () => `10.${(ipSeq >> 8) & 255}.${ipSeq & 255}.${(ipSeq++ % 250) + 1}`;

export type Res = { status: number; json: any; headers: Headers; text: string; ms: number };
export async function call(
  method: string,
  path: string,
  opts: { base?: string; token?: string; body?: unknown; ip?: string; headers?: Record<string, string>; raw?: BodyInit; cookie?: string } = {}
): Promise<Res> {
  const headers: Record<string, string> = { "x-forwarded-for": opts.ip ?? nextIp(), ...(opts.headers ?? {}) };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  if (opts.cookie) headers.cookie = opts.cookie;
  let body: BodyInit | undefined = opts.raw;
  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  const t0 = performance.now();
  const res = await fetch((opts.base ?? A) + path, { method, headers, body, redirect: "manual" });
  const text = await res.text();
  const ms = performance.now() - t0;
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, headers: res.headers, text, ms };
}

export type Member = { id: string; mobile: string; email: string; memberCode: string; token: string; password: string };
let counter = 0;
const uniq = () => `${RUN}${String(++counter).padStart(3, "0")}`;
export const mobileOf = (suffix: string) => `9${suffix.padStart(9, "7")}`.slice(0, 10);

/** Creates a fully-verified member directly in the database (fast, bypasses the HTTP registration path). */
export async function makeMember(
  gender: "groom" | "bride" = "groom",
  o: { verified?: boolean; stage?: number; status?: "ACTIVE" | "PAUSED" | "SUSPENDED"; role?: "MEMBER" | "SUPER_ADMIN" | "RM" | "MODERATOR" | "PARENT_DELEGATE" } = {}
): Promise<Member> {
  await ensureReferenceData(db);
  const u = uniq();
  const mobile = mobileOf(u);
  const email = `atk${u}@example.com`;
  const [row] = await db.insert(users).values({
    memberCode: `JS-A${u}`, phoneE164: mobile, email, role: o.role ?? "MEMBER",
    passwordHash: await hashPasswordAsync(PASSWORD), accountStatus: o.status ?? "ACTIVE",
    phoneVerifiedAt: o.verified === false ? null : new Date(),
  }).returning();
  const id = row!.id;
  await db.insert(profiles).values({
    userId: id, createdFor: "self", gender, firstName: gender === "groom" ? "Rohan" : "Riya",
    lastName: "Atk" + u.slice(-3), dob: gender === "groom" ? "1992-02-02" : "1994-06-06",
    communitySlug: "agarwal", citySlug: "delhi", onboardingStage: o.stage ?? 5, profileCompletionPct: 60,
  });
  await db.insert(partnerPreferences).values({ userId: id, preferredGender: gender === "groom" ? "bride" : "groom" });
  await db.insert(subscriptions).values({ userId: id, planCode: "FREE", billingCycle: "MONTHLY", status: "ACTIVE", endsAt: new Date("2099-01-01") });
  const m: Member = { id, mobile, email, memberCode: `JS-A${u}`, token: "", password: PASSWORD };
  const isStaff = o.role === "SUPER_ADMIN" || o.role === "RM" || o.role === "MODERATOR";
  if ((o.status ?? "ACTIVE") === "ACTIVE") m.token = await loginToken(m, undefined, isStaff);

  return m;
}

export async function loginToken(m: { mobile: string; password: string }, base?: string, isStaff = false): Promise<string> {
  const endpoint = isStaff ? "/api/admin/auth/login" : "/api/auth/login";
  const r = await call("POST", endpoint, { base, headers: { "x-client-type": "mobile" }, body: { identifier: m.mobile, password: m.password } });

  assert.equal(r.status, 200, `login ${m.mobile}: ${r.text}`);
  return r.json.sessionToken as string;
}

export async function staff(role: "SUPER_ADMIN" | "RM" | "MODERATOR") {
  return makeMember("groom", { role });
}

export async function otpFor(mobile: string, purpose: "login" | "reset" | "verify" = "login", token?: string, ip?: string) {
  const r = await call("POST", "/api/auth/otp/send", { token, ip, body: { mobile, purpose } });
  return { res: r, code: r.json?.otpPreviewCode as string | undefined };
}

export async function setDb<T>(fn: () => Promise<T>) { return fn(); }
export { eq };

import { profileMedia, mediaBlobs, encryptAtRest, userBlocks, interests, photoAccessRequests } from "@justshadi/db";
import crypto from "node:crypto";

export async function addMedia(
  userId: string,
  o: { type?: string; visibility?: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST"; approval?: string; orig?: string; wm?: string } = {}
) {
  const key = (s: string) => `atk/${crypto.randomUUID()}/${s}`;
  const ko = key("o"), kw = key("w");
  const put = async (k: string, payload: string) =>
    db.insert(mediaBlobs).values({ mediaKey: k, mimeType: "image/png", dataBase64: encryptAtRest(Buffer.from(payload).toString("base64"), k) });
  await put(ko, o.orig ?? "ORIGINAL-BYTES");
  await put(kw, o.wm ?? "WATERMARKED-BYTES");
  const [row] = await db.insert(profileMedia).values({
    userId, mediaType: o.type ?? "PHOTO", storageKeyOriginal: ko, storageKeyWatermarked: kw,
    visibility: o.visibility ?? "ALL_SIGNED_IN", approvalStatus: o.approval ?? "APPROVED",
  }).returning();
  return row!;
}
export async function block(blockerId: string, blockedId: string) { await db.insert(userBlocks).values({ blockerId, blockedId }); }
export async function acceptInterest(senderId: string, receiverId: string) {
  await db.insert(interests).values({ senderId, receiverId, status: "ACCEPTED", respondedAt: new Date() });
}
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

import { familyDelegates } from "@justshadi/db";
export async function makeDelegate(primaryId: string, permissions = { canShortlist: false, canChat: false, canRespondInterest: false }) {
  const d = await makeMember("groom", { role: "PARENT_DELEGATE" });
  await db.insert(familyDelegates).values({ primaryUserId: primaryId, delegateUserId: d.id, relationship: "Parent", permissions });
  return d;
}
