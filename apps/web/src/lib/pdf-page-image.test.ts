import assert from "node:assert/strict";
import test from "node:test";
import { inflateSync } from "node:zlib";
import { deflate, packNibbles, toPaletteImage } from "./pdf-page-image.ts";

const rgba = (pixels: number[][]) => new Uint8Array(pixels.flatMap((p) => [...p, 255]));

test("flat colours come through exactly, with the paper colour kept", () => {
  const paper = [255, 250, 236], maroon = [106, 21, 32], gold = [181, 135, 42];
  const img = toPaletteImage(rgba([...Array(90).fill(paper), ...Array(6).fill(maroon), ...Array(4).fill(gold)]), 16);
  assert.equal(img.error, 0);
  assert.equal(img.colors, 3);
  const at = (p: number) => Array.from(img.palette.slice(img.indices[p]! * 3, img.indices[p]! * 3 + 3));
  assert.deepEqual([at(0), at(92), at(99)], [paper, maroon, gold]);
});

test("a wide gradient reports an error so it can be kept as JPEG", () => {
  const img = toPaletteImage(rgba(Array.from({ length: 4096 }, (_, i) => [i % 256, (i >> 4) % 256, 255 - (i % 256)])), 16);
  assert.ok(img.colors <= 16);
  assert.ok(img.error > 100);
});

test("4-bit rows are padded to whole bytes and the stream is zlib", async () => {
  const packed = packNibbles(new Uint8Array([1, 2, 3, 4, 5, 6]), 3, 2);
  assert.deepEqual(Array.from(packed), [0x12, 0x30, 0x45, 0x60]);
  assert.deepEqual(Array.from(inflateSync(await deflate(packed))), Array.from(packed));
});
