import assert from "node:assert/strict";
import test from "node:test";
import { normalizeOcrText } from "./ocr-normalize.ts";
import { mergeBiodataOcrReads, scoreOcrRead } from "./ocr.ts";
import { flattenLighting, toGray, toInkGray } from "./image-prep.ts";
import { textFromWords } from "./layout.ts";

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

test("a doubled halant is read as one, even with an invisible joiner between", () => {
  assert.equal(normalizeOcrText("गोत्र: गर्\u094Dग"), "गोत्र: गर्ग");
  assert.equal(normalizeOcrText("गोत्र: गर्\u200C\u094Dग"), "गोत्र: गर्ग");
});

test("toInkGray retains strong dark ink contrast for gold/colored wedding headings over plain luminance", () => {
  // Gold text (210, 145, 25) on cream background (248, 242, 232)
  const rgba = new Uint8ClampedArray([210, 145, 25, 255, 248, 242, 232, 255]);
  const plain = toGray(rgba, 2, 1);
  const ink = toInkGray(rgba, 2, 1);
  assert.ok(ink.data[0]! < plain.data[0]! - 40, `Expected sharper ink gray (${ink.data[0]}) vs plain (${plain.data[0]})`);
  assert.equal(ink.data[1], plain.data[1], "Cream paper background should stay unchanged");
});

test("flattenLighting locally inverts white-on-dark banner strips on light biodata cards", () => {
  const w = 48;
  const h = 48;
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y < 14) {
        // Dark burgundy top banner with bright white text stroke at y = 6..8, x = 18..28
        const isText = y >= 6 && y <= 8 && x >= 18 && x <= 28;
        data[y * w + x] = isText ? 245 : 32;
      } else {
        // Light cream card body
        data[y * w + x] = 242;
      }
    }
  }
  const flattened = flattenLighting({ data, width: w, height: h });
  const bannerBg = flattened.data[2 * w + 20]!;
  const bannerText = flattened.data[7 * w + 22]!;
  assert.ok(bannerBg > 180, `Expected dark banner background inverted to light, got ${bannerBg}`);
  assert.ok(bannerText < 80, `Expected white banner text inverted to dark ink, got ${bannerText}`);
});

test("mergeBiodataOcrReads supplements missing mobile/DOB from alternate OCR passes", () => {
  const primary = "Name: Kavya Agarwal\nHeight: 5'4\"\nGotra: Garg\nEducation: MBA";
  const backup = "Kavya Agarwal\nDate of Birth: 18/08/1997\nMob: 9811223344";
  const merged = mergeBiodataOcrReads(primary, [backup]);
  assert.match(merged, /Name: Kavya Agarwal/);
  assert.match(merged, /18\/08\/1997/);
  assert.match(merged, /9811223344/);
});

test("textFromWords strips portrait halo noise and splits dual-column biodata tables", () => {
  const text = textFromWords([
    { text: "|", x0: 5, y0: 10, x1: 8, y1: 24, confidence: 20 },
    { text: "Name:", x0: 10, y0: 10, x1: 60, y1: 24, confidence: 92 },
    { text: "Riya", x0: 66, y0: 10, x1: 95, y1: 24, confidence: 94 },
    { text: "Father:", x0: 260, y0: 10, x1: 310, y1: 24, confidence: 91 },
    { text: "Rajesh", x0: 318, y0: 10, x1: 365, y1: 24, confidence: 93 },
    { text: "DOB:", x0: 10, y0: 40, x1: 50, y1: 54, confidence: 90 },
    { text: "12/05/1996", x0: 58, y0: 40, x1: 120, y1: 54, confidence: 95 },
    { text: "Mobile:", x0: 260, y0: 40, x1: 315, y1: 54, confidence: 92 },
    { text: "9811223344", x0: 322, y0: 40, x1: 395, y1: 54, confidence: 96 },
    { text: "Gotra:", x0: 10, y0: 70, x1: 55, y1: 84, confidence: 91 },
    { text: "Goyal", x0: 62, y0: 70, x1: 105, y1: 84, confidence: 90 },
    { text: "City:", x0: 260, y0: 70, x1: 295, y1: 84, confidence: 92 },
    { text: "Delhi", x0: 302, y0: 70, x1: 345, y1: 84, confidence: 94 },
    { text: "Height:", x0: 10, y0: 100, x1: 60, y1: 114, confidence: 93 },
    { text: "5'5\"", x0: 66, y0: 100, x1: 95, y1: 114, confidence: 92 },
    { text: "Mother:", x0: 260, y0: 100, x1: 312, y1: 114, confidence: 90 },
    { text: "Sunita", x0: 320, y0: 100, x1: 365, y1: 114, confidence: 92 },
  ]);
  assert.doesNotMatch(text, /^\|/m);
  const nameIdx = text.indexOf("Name: Riya");
  const gotraIdx = text.indexOf("Gotra: Goyal");
  const fatherIdx = text.indexOf("Father: Rajesh");
  assert.ok(nameIdx >= 0 && gotraIdx > nameIdx && fatherIdx > gotraIdx, "Expected left column before right column");
});
