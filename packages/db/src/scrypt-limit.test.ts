import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPasswordAsync, verifyPasswordAsync, PasswordHashBusyError } from "./crypto.ts";

describe("scrypt concurrency cap", () => {
  it("still hashes and verifies normally under the default cap", async () => {
    const h = await hashPasswordAsync("Correct-Horse-Battery-9");
    assert.equal(await verifyPasswordAsync("Correct-Horse-Battery-9", h), true);
    assert.equal(await verifyPasswordAsync("wrong", h), false);
  });
  it("handles a burst bigger than the concurrency cap without failing", async () => {
    const h = await hashPasswordAsync("Another-Strong-Pass-1");
    const results = await Promise.all(Array.from({ length: 24 }, (_, i) => verifyPasswordAsync(i % 2 ? "Another-Strong-Pass-1" : "nope", h)));
    assert.deepEqual(results, Array.from({ length: 24 }, (_, i) => i % 2 === 1));
  });
  it("exports a typed error for saturation", () => {
    assert.equal(new PasswordHashBusyError().name, "PasswordHashBusyError");
  });
});
