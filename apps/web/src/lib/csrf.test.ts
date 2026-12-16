import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCsrf, parseTrustedOrigins } from "./csrf.ts";

const base = { method: "POST", pathname: "/api/app/interests", host: "justshadi.in", origin: null, secFetchSite: null } as const;

test("safe methods are never blocked", () => {
  assert.equal(checkCsrf({ ...base, method: "GET", origin: "https://evil.test", secFetchSite: "cross-site" }).allowed, true);
});
test("same-origin browser POST is allowed", () => {
  assert.equal(checkCsrf({ ...base, origin: "https://justshadi.in", secFetchSite: "same-origin" }).allowed, true);
});
test("cross-site browser POST is blocked", () => {
  assert.equal(checkCsrf({ ...base, origin: "https://evil.test", secFetchSite: "cross-site" }).allowed, false);
});
test("same-site (sibling subdomain) POST is blocked unless trusted", () => {
  const input = { ...base, origin: "https://staging.justshadi.in", secFetchSite: "same-site" };
  assert.equal(checkCsrf(input).allowed, false);
  assert.equal(checkCsrf({ ...input, trustedOrigins: ["https://staging.justshadi.in"] }).allowed, true);
});
test("mismatched Origin without Fetch-Metadata is blocked (older browsers)", () => {
  assert.equal(checkCsrf({ ...base, origin: "https://evil.test" }).allowed, false);
  assert.equal(checkCsrf({ ...base, origin: "null" }).allowed, false);
  assert.equal(checkCsrf({ ...base, origin: "not a url" }).allowed, false);
});
test("clients that send no browser headers (mobile app, curl) are allowed", () => {
  assert.equal(checkCsrf(base).allowed, true);
});
test("payment webhook is exempt, other routes are not", () => {
  assert.equal(checkCsrf({ ...base, pathname: "/api/webhooks/razorpay", secFetchSite: "cross-site" }).allowed, true);
  assert.equal(checkCsrf({ ...base, pathname: "/api/webhooks/other", secFetchSite: "cross-site" }).allowed, false);
});
test("non-API paths are untouched", () => {
  assert.equal(checkCsrf({ ...base, pathname: "/membership", secFetchSite: "cross-site" }).allowed, true);
});
test("trusted origin list parsing", () => {
  assert.deepEqual(parseTrustedOrigins(" https://A.test/ , ,https://b.test"), ["https://a.test", "https://b.test"]);
  assert.deepEqual(parseTrustedOrigins(undefined), []);
});
