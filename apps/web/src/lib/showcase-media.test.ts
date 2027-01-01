import assert from "node:assert/strict";
import { test } from "node:test";
import { parseByteRange, sanitizeShowcaseMime } from "./showcase-media.ts";
import { computeAdaptiveVideoPlan } from "./client-video-compress.ts";

test("parseByteRange returns full 200 range when header is absent", () => {
  assert.deepEqual(parseByteRange(null, 1024), { status: 200, start: 0, end: 1023 });
});

test("parseByteRange handles explicit start-end, open-ended, and suffix ranges", () => {
  assert.deepEqual(parseByteRange("bytes=0-99", 1024), { status: 206, start: 0, end: 99 });
  assert.deepEqual(parseByteRange("bytes=500-", 1024), { status: 206, start: 500, end: 1023 });
  assert.deepEqual(parseByteRange("bytes=-256", 1024), { status: 206, start: 768, end: 1023 });
  assert.deepEqual(parseByteRange("bytes=0-5000", 1024), { status: 206, start: 0, end: 1023 });
});

test("parseByteRange rejects out-of-bounds or empty targets cleanly", () => {
  assert.equal(parseByteRange("bytes=1024-", 1024), "unsatisfiable");
  assert.equal(parseByteRange("bytes=200-100", 1024), "unsatisfiable");
  assert.equal(parseByteRange("bytes=0-10", 0), "unsatisfiable");
});

test("sanitizeShowcaseMime accepts light WebM & MP4 formats and rejects others", () => {
  assert.equal(sanitizeShowcaseMime("video/webm;codecs=vp9"), "video/webm");
  assert.equal(sanitizeShowcaseMime("video/mp4;codecs=avc1.42E01E"), "video/mp4");
  assert.equal(sanitizeShowcaseMime("video/x-msvideo"), null);
});

test("computeAdaptiveVideoPlan scales down smoothly, produces even dimensions, and trims >60s clips", () => {
  const pass1 = computeAdaptiveVideoPlan({
    srcWidth: 1920,
    srcHeight: 1080,
    durationSec: 20,
    keepAudio: false,
    pass: 1,
  });
  assert.equal(pass1.width, 960);
  assert.equal(pass1.height % 2, 0);
  assert.equal(pass1.trimmedTo60s, false);
  assert.ok(pass1.videoBitsPerSecond <= 1_150_000 && pass1.videoBitsPerSecond >= 220_000);

  const pass2Long = computeAdaptiveVideoPlan({
    srcWidth: 1280,
    srcHeight: 721,
    durationSec: 95,
    keepAudio: true,
    pass: 2,
  });
  assert.equal(pass2Long.width, 720);
  assert.equal(pass2Long.height % 2, 0);
  assert.equal(pass2Long.trimmedTo60s, true);
  assert.equal(pass2Long.encodeDurationSec, 60);
  assert.equal(pass2Long.audioBitsPerSecond, 48_000);
});
