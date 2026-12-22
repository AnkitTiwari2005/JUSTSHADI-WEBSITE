import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

// Tailwind silently drops a class it does not know (no error, no CSS). This test fails the build instead, for the two
// mistakes that actually happened: opacity steps that do not exist, and colour names that are not in the theme.
const SRC = join(import.meta.dirname, "..");
const BUILT_IN_STEPS = new Set(["0", "5", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55", "60", "65", "70", "75", "80", "85", "90", "95", "100"]);
const EXTRA_STEPS = new Set(["8", "12", "92"]); // tailwind.config.ts -> theme.extend.opacity

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(tsx|ts)$/.test(name) && !name.endsWith(".test.ts")) out.push(p);
  }
  return out;
}

describe("tailwind classes", () => {
  const sources = files(SRC).map((f) => ({ f, text: readFileSync(f, "utf8") }));

  it("every colour/opacity modifier uses a step that exists", () => {
    const bad: string[] = [];
    const re = /\b(?:bg|border|divide|from|via|to|text|ring|fill|stroke|placeholder|outline|decoration|accent|caret)-(?:ivory|ivory-deep|cream|maroon(?:-[a-z]+)?|gold(?:-[a-z]+)?|ink(?:-[a-z]+)?|parchment|line|muted|white|black)\/(\d+)\b/g;
    for (const { f, text } of sources) {
      for (const m of text.matchAll(re)) {
        if (!BUILT_IN_STEPS.has(m[1]!) && !EXTRA_STEPS.has(m[1]!)) bad.push(`${f.replace(SRC, "src")}: ${m[0]}`);
      }
    }
    assert.deepEqual(bad, [], `Opacity steps that do not exist:\n${bad.join("\n")}`);
  });

  it("custom colour names used in class strings are defined in tailwind.config.ts", () => {
    const config = readFileSync(join(SRC, "..", "tailwind.config.ts"), "utf8");
    for (const name of ["parchment", "line", "muted", "ivory", "cream", "maroon", "gold", "ink"]) {
      assert.match(config, new RegExp(`\\b${name}\\b`), `${name} must be defined in the Tailwind theme`);
    }
  });
});
