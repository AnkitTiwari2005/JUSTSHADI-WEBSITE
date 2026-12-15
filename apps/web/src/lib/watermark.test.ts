import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { processPrivateIdImage, processProtectedPortrait } from "./watermark.ts";

async function png(w: number, h: number): Promise<Buffer> {
  return sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 120, b: 90 } } }).png().toBuffer();
}

test("tiny portraits are watermarked without crashing (tile never larger than the image)", async () => {
  const out = await processProtectedPortrait(await png(40, 40));
  assert.equal(out.mimeType, "image/webp");
  const meta = await sharp(Buffer.from(out.watermarkedBase64, "base64")).metadata();
  assert.equal(meta.width, 40);
  assert.equal(meta.height, 40);
});

test("normal portraits are resized and re-encoded (metadata stripped)", async () => {
  const out = await processProtectedPortrait(await png(2400, 3000));
  const meta = await sharp(Buffer.from(out.cleanBase64, "base64")).metadata();
  assert.ok((meta.width ?? 0) <= 1200 && (meta.height ?? 0) <= 1500);
  assert.equal(meta.exif, undefined);
});

test("decompression bombs are rejected before decoding", async () => {
  // 9000x9000 = 81 MP > 40 MP limit; solid colour compresses to a tiny PNG.
  const bomb = await sharp({ create: { width: 9000, height: 9000, channels: 3, background: "#000" } }).png({ compressionLevel: 9 }).toBuffer();
  await assert.rejects(() => processProtectedPortrait(bomb));
  await assert.rejects(() => processPrivateIdImage(bomb));
});
