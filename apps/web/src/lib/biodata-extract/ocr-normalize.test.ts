import assert from "node:assert/strict";
import test from "node:test";
import { normalizeOcrText } from "./ocr-normalize.ts";
import { scoreOcrRead } from "./ocr.ts";

test("normalizeOcrText repairs noisy OCR biodata labels, colons, dates, phones, and scanner footers", () => {
  const noisy = [
    "©® Scanned with CamScanner",
    "Narne | Riya Oswal",
    "D.0.B ; 14/O8/l998",
    "T1me of B1rth | O8:45 a.m.",
    "G0tra ; Oswal",
    "He1ght | 5'4\"",
    "M0b1le | 98ll223344",
    "---------",
    "Created with Canva",
    "Annual Income: ■20–25 Lakhs",
  ].join("\n");

  const cleaned = normalizeOcrText(noisy);
  assert.doesNotMatch(cleaned, /CamScanner|Canva|----|■/i);
  assert.match(cleaned, /Name: Riya Oswal/);
  assert.match(cleaned, /DOB: 14\/08\/1998/);
  assert.match(cleaned, /Time of Birth: 08:45 AM/);
  assert.match(cleaned, /Gotra: Oswal/);
  assert.match(cleaned, /Height: 5'4"/);
  assert.match(cleaned, /Mobile: 9811223344/);
  assert.match(cleaned, /Annual Income: 20–25 Lakhs/);
});

test("scoreOcrRead prefers structured biodata text over higher-confidence junk", () => {
  const junk = scoreOcrRead("%%%% #### @@@@ random decorative banner", 85);
  const biodata = scoreOcrRead(
    "Name: Ankit Sharma\nDOB: 12/05/1995\nGotra: Bhardwaj\nHeight: 5'9\"\nEducation: B.Tech\nOccupation: Engineer\nFather: Rajesh Sharma\nMobile: 9811223344",
    72
  );
  assert.ok(biodata > junk, `Expected biodata score (${biodata}) > junk score (${junk})`);
});
