import assert from "node:assert/strict";
import test from "node:test";
import {
  estimatePatrikaExport,
  formatPageRanges,
  KUNDLI_FULL_PRESETS,
  KUNDLI_FULL_SECTIONS,
  resolvePageIndexes,
} from "./kundli-sections.ts";

test("Kundli full sections cover pages 1..46 exactly once in order", () => {
  const all = KUNDLI_FULL_SECTIONS.flatMap((s) => s.pages);
  assert.deepEqual(
    all,
    Array.from({ length: 46 }, (_, i) => i)
  );
});

test("every Kundli preset references only valid section IDs", () => {
  const validIds = new Set(KUNDLI_FULL_SECTIONS.map((s) => s.id));
  for (const preset of KUNDLI_FULL_PRESETS) {
    assert.ok(preset.sectionIds.length > 0, `${preset.id} must not be empty`);
    for (const id of preset.sectionIds) assert.ok(validIds.has(id), `unknown section ${id}`);
  }
});

test("resolvePageIndexes deduplicates, sorts, and drops out-of-range indexes", () => {
  assert.deepEqual(resolvePageIndexes(5), [0, 1, 2, 3, 4]);
  assert.deepEqual(resolvePageIndexes(5, [4, -1, 2, 2, 9, 0]), [0, 2, 4]);
  assert.deepEqual(resolvePageIndexes(0, [0, 1]), []);
});

test("formatPageRanges produces compact 1-based page labels", () => {
  assert.equal(formatPageRanges([0]), "1");
  assert.equal(formatPageRanges([8, 9, 10, 11, 12, 13]), "9–14");
  assert.equal(formatPageRanges([0, 1, 4, 8, 9]), "1–2, 5, 9–10");
  assert.equal(formatPageRanges([]), "—");
});

test("estimatePatrikaExport scales cleanly with page count", () => {
  assert.deepEqual(estimatePatrikaExport(0), { sizeLabel: "0 MB", secondsLabel: "0s" });
  const full = estimatePatrikaExport(22);
  const part = estimatePatrikaExport(5);
  assert.equal(full.sizeLabel, "~4.6 MB");
  assert.equal(part.sizeLabel, "~1.1 MB");
});
