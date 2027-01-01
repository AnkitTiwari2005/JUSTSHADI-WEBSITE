import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateSync } from "node:zlib";
import { inflatesWithinLimit } from "./server-pdf-preview.ts";

const pdf = (data: Buffer) =>
  Buffer.concat([Buffer.from("%PDF-1.6\n1 0 obj\n<</Filter/FlateDecode>>stream\n"), data, Buffer.from("\nendstream\nendobj\n")]);

test("ordinary compressed streams are accepted", () => {
  assert.equal(inflatesWithinLimit(pdf(deflateSync("BT /F1 12 Tf (hello) Tj ET".repeat(100))), 1_000_000), true);
});

test("a stream that expands past the allowance is refused", () => {
  assert.equal(inflatesWithinLimit(pdf(deflateSync(Buffer.alloc(5_000_000))), 1_000_000), false);
});

test("a bomb compressed twice is refused too", () => {
  assert.equal(inflatesWithinLimit(pdf(deflateSync(deflateSync(Buffer.alloc(5_000_000)))), 1_000_000), false);
});

test("many streams share one allowance", () => {
  const one = pdf(deflateSync(Buffer.alloc(400_000)));
  assert.equal(inflatesWithinLimit(Buffer.concat([one, one, one]), 1_000_000), false);
});
