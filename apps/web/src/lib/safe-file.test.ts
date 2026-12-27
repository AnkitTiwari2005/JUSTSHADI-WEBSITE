import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { isScriptableImage, sniffViewableType, viewableCopy } from "./safe-file.ts";

const bytes = (...parts: (string | number)[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === "number" ? [p] : [...p].map((c) => c.charCodeAt(0)))));

test("recognises the formats a browser can show without running anything", () => {
  assert.equal(sniffViewableType(bytes("%PDF-1.7\n")), "application/pdf");
  assert.equal(sniffViewableType(bytes(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(sniffViewableType(bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(sniffViewableType(bytes("GIF89a")), "image/gif");
  assert.equal(sniffViewableType(bytes("RIFF", 1, 2, 3, 4, "WEBP")), "image/webp");
  assert.equal(sniffViewableType(bytes("BM", 9, 9, 0, 0, 0, 0, 0, 0)), "image/bmp");
  assert.equal(sniffViewableType(bytes(0, 0, 0, 24, "ftypheic")), "image/heic");
});

test("refuses pages, SVG, documents and text", () => {
  for (const content of [
    "<!doctype html><script>alert(1)</script>",
    "<html><body>",
    "  <svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'>",
    "<?xml version='1.0'?><svg>",
    "BMI: 22, Name: Priya",
    "Name: Priya Sharma",
    "PK\u0003\u0004",
    "{\\rtf1",
    "",
  ]) {
    assert.equal(sniffViewableType(bytes(content)), null, content);
  }
  // A PDF marker further in does not make a page a PDF.
  assert.equal(sniffViewableType(bytes("<script>%PDF-")), null);
});

test("the name and declared type of a file are never trusted", async () => {
  const disguised = new File(["<script>alert(1)</script>"], "biodata.pdf", { type: "application/pdf" });
  assert.equal(await viewableCopy(disguised), null);

  const mislabelled = new File([bytes("%PDF-1.4\n%x")], "biodata.html", { type: "text/html" });
  const copy = await viewableCopy(mislabelled);
  assert.equal(copy?.type, "application/pdf");
});

test("SVG uploads are turned away by name or type", () => {
  assert.equal(isScriptableImage({ name: "photo.SVG", type: "" }), true);
  assert.equal(isScriptableImage({ name: "photo.svgz", type: "" }), true);
  assert.equal(isScriptableImage({ name: "photo", type: "image/svg+xml" }), true);
  assert.equal(isScriptableImage({ name: "photo.png", type: "image/png" }), false);
});

test("no component opens or previews a raw uploaded file", () => {
  // Screens only: helpers in lib/ may decode a file into an <img> they never show or navigate to.
  const root = join(import.meta.dirname, "..", "components");
  const offenders: string[] = [];
  for (const entry of readdirSync(root, { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(entry) || entry.endsWith(".test.ts") || entry.endsWith("safe-file.ts")) continue;
    const source = readFileSync(join(root, entry), "utf8");
    if (/window\.open\(\s*(blobUrl|URL\.createObjectURL)/.test(source)) offenders.push(entry);
    if (/createObjectURL\(\s*(file|tab\.sourceFile|sourceFile)\s*\)/.test(source)) offenders.push(entry);
  }
  assert.deepEqual(offenders, []);
});
