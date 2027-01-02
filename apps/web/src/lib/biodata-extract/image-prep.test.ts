import assert from "node:assert/strict";
import test from "node:test";
import { hasSidewaysText, headlineShare, invertBanners, textBlobs, unreadShare } from "./image-prep.ts";
import { textFromWords } from "./layout.ts";
import { normalizeOcrText } from "./ocr-normalize.ts";
import { ocrLaneCount } from "./ocr.ts";

/** A white page with black boxes drawn on it. */
function sheet(width: number, height: number, boxes: ReadonlyArray<readonly [number, number, number, number, number?]>) {
  const data = new Uint8Array(width * height).fill(240);
  for (const [x0, y0, w, h, level = 20] of boxes) {
    for (let y = y0; y < y0 + h; y++) data.fill(level, y * width + x0, y * width + x0 + w);
  }
  return { data, width, height };
}

test("a head line across a word marks it as Devanagari; separate letters do not", () => {
  // Letters are thin uprights; a Devanagari word has the same uprights joined along the top.
  const uprights = (x: number, y: number) => [0, 12, 24, 36].map((dx) => [x + dx, y, 4, 24] as const);
  const latin = sheet(600, 600, [...uprights(40, 60), ...uprights(40, 120), ...uprights(200, 60)]);
  const hindi = sheet(600, 600, [
    ...uprights(40, 60),
    [40, 64, 40, 4],
    ...uprights(40, 120),
    [40, 124, 40, 4],
    ...uprights(200, 60),
    [200, 64, 40, 4],
  ]);
  assert.equal(headlineShare(textBlobs(latin)), 0);
  assert.ok(headlineShare(textBlobs(hindi)) > 90);
});

test("writing that no word covers is reported, so the page is read again", () => {
  const page = sheet(600, 600, [
    [40, 60, 60, 20],
    [40, 120, 60, 20],
    [300, 60, 60, 20],
    [300, 120, 60, 20],
  ]);
  const blobs = textBlobs(page);
  const left = [
    { x0: 38, y0: 58, x1: 102, y1: 82 },
    { x0: 38, y0: 118, x1: 102, y1: 142 },
  ];
  const right = left.map((w) => ({ ...w, x0: w.x0 + 260, x1: w.x1 + 260 }));
  assert.equal(unreadShare(blobs, [...left, ...right]), 0);
  assert.equal(unreadShare(blobs, right), 50);
});

test("white letters on a header bar are flipped without touching the lines beside it", () => {
  // A dark bar across the page with two white letters in it, and a line of writing under it.
  const page = sheet(400, 400, [
    [20, 40, 360, 40],
    [40, 50, 8, 20, 240],
    [60, 50, 8, 20, 240],
    [40, 100, 60, 16],
  ]);
  const out = invertBanners(page.data, 400, 400);
  const at = (x: number, y: number) => out[y * 400 + x]!;
  assert.ok(at(200, 60) > 200, "the bar becomes paper");
  assert.ok(at(44, 60) < 60, "the letter becomes ink");
  assert.ok(at(50, 108) < 60, "the line under the bar is still ink");
  assert.equal(page.data[60 * 400 + 200], 20, "the input is not changed");
});

test("a second reading engine is used only where the computer can carry it", () => {
  assert.equal(ocrLaneCount(undefined), 1);
  assert.equal(ocrLaneCount({ hardwareConcurrency: 2, deviceMemory: 8 }), 1);
  assert.equal(ocrLaneCount({ hardwareConcurrency: 8, deviceMemory: 2 }), 1);
  assert.equal(ocrLaneCount({ hardwareConcurrency: 4 }), 2);
  assert.equal(ocrLaneCount({ hardwareConcurrency: 16, deviceMemory: 8 }), 2);
});

test("a dotted D.O.B label survives its low reading confidence", () => {
  const word = (text: string, x0: number, confidence: number) => ({ text, confidence, x0, y0: 10, x1: x0 + 80, y1: 30 });
  assert.match(textFromWords([word("D.O.B", 0, 18), word("8th", 400, 96)]), /D\.O\.B\s+8th/);
  assert.equal(textFromWords([word("~.", 0, 18), word("8th", 400, 96)]), "8th");
});

test("sideways word-width blobs trigger rotation rescue while sparse upright art does not", () => {
  const empty = sheet(600, 600, []);
  assert.equal(hasSidewaysText(empty, textBlobs(empty)), false);

  const verticalWords: Array<readonly [number, number, number, number]> = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      verticalWords.push([60 + row * 110, 50 + col * 140, 20, 90]);
    }
  }
  const sideways = sheet(600, 600, verticalWords);
  assert.equal(hasSidewaysText(sideways, textBlobs(sideways)), true);
});

test("normalizeOcrText preserves colon spacing after cleaning leading plus bullets", () => {
  assert.equal(normalizeOcrText("Name: + Rahul Verma"), "Name: Rahul Verma");
  assert.equal(normalizeOcrText("Gotra\t+ Shandilya"), "Gotra\tShandilya");
});
