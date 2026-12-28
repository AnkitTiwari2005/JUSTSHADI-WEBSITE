import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const src = join(import.meta.dirname, "..");

test("the costly anonymous and upload routes count in the database", () => {
  for (const route of ["profiles", "kundli", "media/upload", "auth/demo-login"]) {
    assert.match(readFileSync(join(src, "app", "api", route, "route.ts"), "utf8"), /await checkSharedRateLimit\(/, route);
  }
});

test("a missing table or database never blocks a request", () => {
  const code = readFileSync(join(src, "lib", "shared-rate-limit.ts"), "utf8");
  assert.match(code, /catch \(err\) \{[\s\S]*return true;/);
  assert.ok(code.indexOf("checkRateLimit(key, max, windowMs)") < code.indexOf("countSharedHit(getDb()"), "the in-process limit runs first");
});
