import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const webRoot = path.resolve(import.meta.dirname, "..");
const pubDir = path.join(webRoot, "public");

function pkgDir(pkgName) {
  return path.dirname(require.resolve(`${pkgName}/package.json`));
}

function copyFileClean(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function copyDirClean(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) copyDirClean(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

const pdfjsDir = pkgDir("pdfjs-dist");
copyFileClean(path.join(pdfjsDir, "legacy/build/pdf.worker.min.mjs"), path.join(pubDir, "workers/pdf.worker.min.mjs"));
copyDirClean(path.join(pdfjsDir, "cmaps"), path.join(pubDir, "workers/pdfjs-cmaps"));

const tessDir = pkgDir("tesseract.js");
copyFileClean(path.join(tessDir, "dist/worker.min.js"), path.join(pubDir, "ocr/worker.min.js"));

const tessRequire = createRequire(require.resolve("tesseract.js/package.json"));
let tessCorePkgJson;
try {
  tessCorePkgJson = require.resolve("tesseract.js-core/package.json");
} catch {
  tessCorePkgJson = tessRequire.resolve("tesseract.js-core/package.json");
}
const tessCoreDir = path.dirname(tessCorePkgJson);
for (const coreFile of [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
]) {
  copyFileClean(path.join(tessCoreDir, coreFile), path.join(pubDir, "ocr/core", coreFile));
}

const engDir = pkgDir("@tesseract.js-data/eng");
copyFileClean(path.join(engDir, "4.0.0_best_int/eng.traineddata.gz"), path.join(pubDir, "ocr/lang/eng.traineddata.gz"));

const hinDir = pkgDir("@tesseract.js-data/hin");
copyFileClean(path.join(hinDir, "4.0.0_best_int/hin.traineddata.gz"), path.join(pubDir, "ocr/lang/hin.traineddata.gz"));

console.log("[sync-extractor-assets] synced PDF.js worker/cmaps and Tesseract OCR worker/core/eng+hin cleanly.");
