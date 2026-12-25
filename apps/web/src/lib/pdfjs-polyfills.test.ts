import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { ensurePdfjsPolyfills } from "./pdfjs-polyfills.ts";

test("ensurePdfjsPolyfills fills Promise.withResolvers, toSpliced, findLast, at, and Object.hasOwn when missing", async () => {
  const savedPromise = Object.getOwnPropertyDescriptor(Promise, "withResolvers");
  const savedToSpliced = Object.getOwnPropertyDescriptor(Array.prototype, "toSpliced");
  const savedFindLast = Object.getOwnPropertyDescriptor(Array.prototype, "findLast");
  const savedAt = Object.getOwnPropertyDescriptor(Array.prototype, "at");
  const savedHasOwn = Object.getOwnPropertyDescriptor(Object, "hasOwn");

  try {
    // @ts-expect-error simulating older browser missing ES2024 API
    delete Promise.withResolvers;
    // @ts-expect-error simulating older browser missing ES2023 API
    delete Array.prototype.toSpliced;
    // @ts-expect-error simulating older browser missing ES2023 API
    delete Array.prototype.findLast;
    // @ts-expect-error simulating older browser missing ES2022 API
    delete Array.prototype.at;
    // @ts-expect-error simulating older browser missing ES2022 API
    delete Object.hasOwn;

    ensurePdfjsPolyfills();

    assert.equal(typeof Promise.withResolvers, "function");
    const d1 = Promise.withResolvers<number>();
    d1.resolve(42);
    assert.equal(await d1.promise, 42);

    const d2 = Promise.withResolvers<number>();
    d2.reject(new Error("boom"));
    await assert.rejects(() => d2.promise, /boom/);

    const arr = [1, 2, 3, 4];
    const spliced = arr.toSpliced(1, 2, 99);
    assert.deepEqual(arr, [1, 2, 3, 4]);
    assert.deepEqual(spliced, [1, 99, 4]);
    assert.deepEqual(arr.toSpliced(2), [1, 2]);

    assert.equal(arr.findLast((x) => x % 2 === 1), 3);
    assert.equal(arr.findLast((x) => x > 10), undefined);

    assert.equal(arr.at(-1), 4);
    assert.equal(arr.at(1), 2);
    assert.equal(arr.at(99), undefined);

    const bare = Object.create(null) as Record<string, number>;
    bare.a = 1;
    assert.equal(Object.hasOwn(bare, "a"), true);
    assert.equal(Object.hasOwn(bare, "toString"), false);
  } finally {
    if (savedPromise) Object.defineProperty(Promise, "withResolvers", savedPromise);
    if (savedToSpliced) Object.defineProperty(Array.prototype, "toSpliced", savedToSpliced);
    if (savedFindLast) Object.defineProperty(Array.prototype, "findLast", savedFindLast);
    if (savedAt) Object.defineProperty(Array.prototype, "at", savedAt);
    if (savedHasOwn) Object.defineProperty(Object, "hasOwn", savedHasOwn);
  }
});

test("synced public/workers/pdf.worker.min.mjs prepends working polyfill header for isolated Worker scopes", () => {
  const workerPath = path.resolve(import.meta.dirname, "../../public/workers/pdf.worker.min.mjs");
  const content = fs.readFileSync(workerPath, "utf8");
  assert.match(content, /^\/\* JustShadi older-browser shims for PDF\.js worker \*\//);

  const markerEnd = content.indexOf("/**\n * @licstart");
  assert.ok(markerEnd > 100, "Expected polyfill header right before PDF.js worker license notice");
  const header = content.slice(0, markerEnd);

  // Execute the worker header inside a simulated older-browser realm lacking Promise.withResolvers etc.
  const ctx = vm.createContext({});
  vm.runInContext(
    `delete Promise.withResolvers; delete Array.prototype.toSpliced; delete Array.prototype.findLast; delete Array.prototype.at; delete Object.hasOwn;`,
    ctx
  );
  vm.runInContext(header, ctx);
  const ok = vm.runInContext(
    `(function(){
      var d = Promise.withResolvers();
      d.resolve("ok");
      var a = [1, 2, 3].toSpliced(1, 1, 9);
      return typeof Promise.withResolvers === "function"
        && a.join(",") === "1,9,3"
        && [1,2,3,4].findLast(function(x){ return x % 2 === 0; }) === 4
        && [10,20,30].at(-1) === 30
        && Object.hasOwn({k:1}, "k") === true;
    })()`,
    ctx
  );
  assert.equal(ok, true);
});
