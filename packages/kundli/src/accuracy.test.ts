import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateAshtakootMatch,
  computeCompletePersonReport,
  computePersonChart,
  computeVivahMuhuratWindows,
  inferNakshatraFromName,
  type KundliPersonInput,
} from "./index.ts";

const star = (nakshatraIndex: number, charan = 1): KundliPersonInput => ({
  name: "Test",
  mode: "nakshatra",
  nakshatraIndex,
  charan,
});

describe("name letters (Avakahada)", () => {
  const cases: [string, string, number][] = [
    ["Ankit", "Krittika", 1],
    ["Ishita", "Krittika", 2],
    ["Priya", "Uttara Phalguni", 4],
    ["Deepak", "Purva Bhadrapada", 4],
    ["Naveen", "Anuradha", 1],
    ["Shivani", "Shatabhisha", 3],
    ["Jyoti", "Shravana", 1],
    ["Tushar", "Vishakha", 2],
    ["प्रिया", "Uttara Phalguni", 4],
    ["कृष्ण", "Mrigashira", 4],
    ["डॉ. नेहा", "Anuradha", 4],
  ];
  for (const [name, nakshatra, charan] of cases) {
    it(name, () => {
      const got = inferNakshatraFromName(name);
      assert.equal(got.nakshatra.en, nakshatra);
      assert.equal(got.charan, charan);
    });
  }

  it("refuses to invent a Nakshatra when there is no readable letter", () => {
    assert.throws(() => inferNakshatraFromName("123"));
  });
});

describe("matching", () => {
  it("never praises a match with an open Nadi Dosha", () => {
    let checked = 0;
    for (let g = 0; g < 27; g++) {
      for (let b = 0; b < 27; b++) {
        const match = calculateAshtakootMatch(star(g), star(b));
        const nadi = match.kootas.find((k) => k.key === "nadi")!;
        if (nadi.score === 0 && !/cancel/i.test(nadi.note) && match.totalScore >= 18) {
          assert.match(match.verdict.titleEn, /needs review/);
          checked++;
        }
      }
    }
    assert.ok(checked > 0);
  });
});

describe("birth time not known", () => {
  const report = computeCompletePersonReport({
    name: "Test",
    mode: "birth",
    dob: "1995-05-15",
    timeUnknown: true,
  });

  it("counts every house from the Moon, not from an invented noon Lagna", () => {
    const moon = report.planets.find((p) => p.key === "Moon")!;
    assert.equal(report.lagnaSignIndex, moon.signIndex);
    assert.equal(moon.house, 1);
    assert.ok(report.planets.every((p) => p.house === ((p.signIndex - moon.signIndex + 12) % 12) + 1));
  });

  it("says when the Moon changed Nakshatra that day", () => {
    assert.match(computePersonChart({ name: "T", mode: "birth", dob: "1995-05-15", timeUnknown: true }).moonDoubt!.en, /Vishakha to Anuradha/);
    assert.equal(computePersonChart({ name: "T", mode: "birth", dob: "1995-05-15", time: "10:30" }).moonDoubt, null);
  });
});

describe("Vivah periods", () => {
  const rows = computeVivahMuhuratWindows(null, null, 24, "2026-12-31");
  const on = (date: string) => rows.find((r) => r.startDate <= date && date <= r.endDate)!;

  it("closes Kharmas and Chaturmas fortnights", () => {
    assert.equal(on("2027-01-05").verdict, "stop");
    assert.equal(on("2027-08-01").verdict, "stop");
  });

  it("dates a bar that ends inside a fortnight (Devuthani, November 2027)", () => {
    const row = on("2027-11-01");
    assert.notEqual(row.verdict, "stop");
    assert.match(row.restrictionsEn.join(), /Chaturmas \(till (09|10)-11\)/);
  });
});
