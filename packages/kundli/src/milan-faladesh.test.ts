import test from "node:test";
import assert from "node:assert/strict";
import { calculateCompleteMatchReport } from "./advanced.ts";
import { buildMilanPhaladesh } from "./milan-faladesh.ts";

const at = { lat: 28.61, lng: 77.2, tzOffsetHours: 5.5 };
const birth = (name: string, i: number) => ({
  ...at,
  name,
  mode: "birth" as const,
  dob: `${1970 + (i % 40)}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
  time: `${String((i * 7) % 24).padStart(2, "0")}:20`,
});

test("every koota and summary block is filled in both languages for many couples", () => {
  for (let i = 0; i < 80; i++) {
    const r = calculateCompleteMatchReport(birth("Var", i), birth("Vadhu", i * 5 + 3), "en");
    const f = buildMilanPhaladesh(r);
    assert.equal(f.kootas.length, 8);
    assert.ok(f.summary.length >= 4);
    for (const block of [...f.kootas, ...f.summary]) {
      for (const text of [block.title.en, block.title.hi, block.text.en, block.text.hi]) {
        assert.ok(text.length >= 2, "empty text"); // "गण" is two characters
        assert.doesNotMatch(text, /undefined|NaN|\[object|\.\./);
      }
      assert.doesNotMatch(block.text.en, /\b(death|die|lifespan|longevity|widow|infertil|progeny|genetic)/i);
    }
  }
});

test("a match made from stars alone claims no Manglik verdict and no dasha timing", () => {
  const star = (name: string, nakshatraIndex: number) => ({ ...at, name, mode: "nakshatra" as const, nakshatraIndex, charan: 2 });
  for (let i = 0; i < 27; i++) {
    const r = calculateCompleteMatchReport(star("Var", i), star("Vadhu", (i + 11) % 27), "en");
    const manglik = r.doshaCards.find((c) => c.key === "manglik")!;
    assert.equal(manglik.assessed, false);
    assert.equal(manglik.present, false);
    assert.deepEqual([...manglik.pariharaEn, ...manglik.remediesEn], []);
    for (const person of [r.groom, r.bride]) {
      assert.equal(person.manglik.isManglik, false);
      assert.equal(person.manglik.labelEn, "Needs birth date & time");
    }
    assert.ok(!buildMilanPhaladesh(r).summary.some((s) => s.title.en === "Timing for you both"));
  }
});

test("with an unknown birth time Manglik parity is reported as not assessed", () => {
  const r = calculateCompleteMatchReport({ ...birth("Var", 1), timeUnknown: true }, birth("Vadhu", 2), "en");
  assert.equal(r.doshaCards.find((c) => c.key === "manglik")!.assessed, false);
});
