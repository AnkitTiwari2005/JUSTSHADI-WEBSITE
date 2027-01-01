import assert from "node:assert/strict";
import crypto from "node:crypto";
import { test } from "node:test";
import { isExpoPushToken } from "./push-sender.ts";
import { resolveMobileSku, verifyAppleJwsChain } from "./iap-verify.ts";

test("IAP SKU map resolves all mobile Apple/Google products cleanly", () => {
  assert.deepEqual(resolveMobileSku("in.justshadi.gold.annual"), {
    productId: "in.justshadi.gold.annual",
    planCode: "GOLD",
    billingCycle: "ANNUAL",
  });
  assert.equal(resolveMobileSku("unknown.sku"), null);
});

test("Apple JWS verifier rejects malformed tokens and untrusted root certificates", () => {
  assert.equal(verifyAppleJwsChain("not-a-jwt").ok, false);

  const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const header = Buffer.from(JSON.stringify({ alg: "ES256", x5c: ["bad", "bad2"] })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ bundleId: "in.justshadi.app", transactionId: "tx1" })).toString("base64url");
  const sig = crypto.sign("sha256", Buffer.from(`${header}.${payload}`), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
  const res = verifyAppleJwsChain(`${header}.${payload}.${sig}`);
  assert.equal(res.ok, false);
});

test("Push token validator accepts genuine Expo tokens only", () => {
  assert.equal(isExpoPushToken("ExponentPushToken[abcDEF_123-456]"), true);
  assert.equal(isExpoPushToken("ExpoPushToken[xyzXYZ_987654]"), true);
  assert.equal(isExpoPushToken("invalid-token"), false);
  assert.equal(isExpoPushToken(""), false);
});
