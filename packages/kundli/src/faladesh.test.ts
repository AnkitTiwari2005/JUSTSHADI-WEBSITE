import test from "node:test";
import assert from "node:assert/strict";
import { computeCompletePersonReport } from "./advanced.ts";
import { buildFaladesh, type FaladeshBlock } from "./faladesh.ts";

const person = { name: "Test", mode: "birth" as const, dob: "1996-11-03", time: "06:45", lat: 28.61, lng: 77.2, tzOffsetHours: 5.5 };
const all = (f: ReturnType<typeof buildFaladesh>): FaladeshBlock[] => [...f.nature, ...f.grahaPhal, ...f.lifeAreas, ...f.wellbeing, ...f.dasha];

test("every block of the reading is filled in both languages, for many birth dates", () => {
  for (let i = 0; i < 60; i++) {
    const dob = `${1960 + i}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`;
    const f = buildFaladesh(computeCompletePersonReport({ ...person, dob, time: `${String(i % 24).padStart(2, "0")}:15` }));
    assert.equal(f.grahaPhal.length, 9);
    assert.equal(f.lifeAreas.length, 6);
    assert.ok(f.dasha.length >= 1 && f.remedies.length >= 1);
    for (const block of all(f)) {
      for (const text of [block.title.en, block.title.hi, block.text.en, block.text.hi]) {
        assert.ok(text.length > 3, `empty text for ${dob}`);
        assert.doesNotMatch(text, /undefined|NaN|\[object|\.\./);
      }
    }
  }
});

test("without a birth time the houses are read from the Moon sign and the reading says so", () => {
  const report = computeCompletePersonReport({ ...person, timeUnknown: true });
  const f = buildFaladesh(report);
  assert.match(f.basis.en, /Moon sign/);
  const moon = f.grahaPhal.find((g) => g.planet === "Moon")!;
  assert.match(moon.title.en, /1st house/);
});

test("the reading contains no lifespan, death or disease predictions", () => {
  for (let i = 0; i < 40; i++) {
    const f = buildFaladesh(computeCompletePersonReport({ ...person, dob: `${1970 + i}-0${(i % 9) + 1}-1${i % 9}` }));
    const text = all(f).map((x) => x.text.en).join(" ");
    assert.doesNotMatch(text, /\b(death|die|lifespan|longevity|cancer (disease)|accident|widow)\b/i);
  }
});
