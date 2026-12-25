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

// Web Workers run in a separate global scope from `window`, so prepend older-browser shims
// (Chrome/Edge < 119, Firefox < 121, Safari < 17.4) directly onto the copied PDF.js worker.
const PDFJS_WORKER_POLYFILL = `/* JustShadi older-browser shims for PDF.js worker */
(function(){
if(typeof Promise!=="undefined"&&typeof Promise.withResolvers!=="function"){
  Object.defineProperty(Promise,"withResolvers",{configurable:true,writable:true,value:function(){var resolve,reject,C=typeof this==="function"?this:Promise;var promise=new C(function(res,rej){resolve=res;reject=rej;});return{promise:promise,resolve:resolve,reject:reject};}});
}
if(typeof Array.prototype.toSpliced!=="function"){
  Object.defineProperty(Array.prototype,"toSpliced",{configurable:true,writable:true,value:function(start,deleteCount){var c=Array.prototype.slice.call(this);if(arguments.length===0)return c;if(arguments.length===1){c.splice(start);}else{var args=[start,deleteCount];for(var i=2;i<arguments.length;i++)args.push(arguments[i]);c.splice.apply(c,args);}return c;}});
}
if(typeof Array.prototype.findLast!=="function"){
  Object.defineProperty(Array.prototype,"findLast",{configurable:true,writable:true,value:function(fn,thisArg){for(var i=this.length-1;i>=0;i--){if(fn.call(thisArg,this[i],i,this))return this[i];}return undefined;}});
}
if(typeof Array.prototype.at!=="function"){
  Object.defineProperty(Array.prototype,"at",{configurable:true,writable:true,value:function(idx){var n=Math.trunc(Number(idx))||0;var k=n<0?this.length+n:n;return(k<0||k>=this.length)?undefined:this[k];}});
}
if(typeof Object.hasOwn!=="function"){
  Object.defineProperty(Object,"hasOwn",{configurable:true,writable:true,value:function(o,k){return Object.prototype.hasOwnProperty.call(Object(o),k);}});
}
})();
`;

const pdfjsDir = pkgDir("pdfjs-dist");
const workerSrc = fs.readFileSync(path.join(pdfjsDir, "legacy/build/pdf.worker.min.mjs"), "utf8");
const workerDest = path.join(pubDir, "workers/pdf.worker.min.mjs");
fs.mkdirSync(path.dirname(workerDest), { recursive: true });
fs.writeFileSync(workerDest, PDFJS_WORKER_POLYFILL + workerSrc, "utf8");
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

console.log("[sync-extractor-assets] synced PDF.js worker (with compat polyfills)/cmaps and Tesseract OCR worker/core/eng+hin cleanly.");
