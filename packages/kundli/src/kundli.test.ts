import test from "node:test";
import assert from "node:assert/strict";
import { calculateAshtakootMatch, computePersonChart } from "./match.ts";

test("Vedic astronomy accurately places synthetic couple Rashi/Nakshatra & computes Ashtakoot", () => {
  const res = calculateAshtakootMatch(
    {
      name: "RohanTest",
      mode: "birth",
      dob: "1993-08-20",
      time: "14:15",
      lat: 28.6139,
      lng: 77.209,
      tzOffsetHours: 5.5,
    },
    {
      name: "AnanyaTest",
      mode: "birth",
      dob: "1995-05-15",
      time: "10:30",
      lat: 28.6139,
      lng: 77.209,
      tzOffsetHours: 5.5,
    },
    "en"
  );

  // Observed on live justshadi.in: Groom = Kanya / Uttara Phalguni, Bride = Vrishchika / Anuradha
  assert.ok(res.groomSummary.rashi.en.includes("Kanya"), `Got ${res.groomSummary.rashi.en}`);
  assert.equal(res.groomSummary.nakshatra.en, "Uttara Phalguni");
  assert.ok(res.brideSummary.rashi.en.includes("Vrishchika"), `Got ${res.brideSummary.rashi.en}`);
  assert.equal(res.brideSummary.nakshatra.en, "Anuradha");
  assert.ok(res.totalScore >= 24 && res.totalScore <= 30, `Unexpected score ${res.totalScore}`);
});

test("computePersonChart enforces inline missing birth time check unless timeUnknown=true", () => {
  assert.throws(() =>
    computePersonChart({
      name: "MissingTime",
      mode: "birth",
      dob: "1996-01-10",
      timeUnknown: false,
    })
  );

  const ok = computePersonChart({
    name: "UnknownTime",
    mode: "birth",
    dob: "1996-01-10",
    timeUnknown: true,
  });
  assert.ok(ok.rashi.en.length > 0);
});

test("Supports Name and Nakshatra modes in bilingual Hindi/English", () => {
  const res = calculateAshtakootMatch(
    { name: "Vikram", mode: "name" },
    { name: "Aanya", mode: "name" },
    "hi"
  );
  assert.equal(res.lang, "hi");
  assert.equal(res.kootas.length, 8);
  assert.ok(res.verdict.titleHi.length > 0);
  assert.ok(res.kootas[0]!.noteHi && res.kootas[0]!.note.includes("तालमेल"));
});

test("computePersonChart rejects nonexistent calendar dates and invalid times", () => {
  assert.throws(() =>
    computePersonChart({
      name: "BadDate",
      mode: "birth",
      dob: "1995-02-30",
      time: "10:30",
    })
  );
  assert.throws(() =>
    computePersonChart({
      name: "BadTime",
      mode: "birth",
      dob: "1995-05-15",
      time: "25:99",
    })
  );
});

test("name / nakshatra modes never claim a Manglik finding", async () => {
  const { computePersonChart, calculateAshtakootMatch } = await import("./match.ts");
  const byName = computePersonChart({ name: "Aarav", mode: "name" });
  const byNak = computePersonChart({ name: "Riya", mode: "nakshatra", nakshatraIndex: 3, charan: 2 });
  assert.equal(byName.manglikKnown, false);
  assert.equal(byNak.manglikKnown, false);
  assert.equal(byName.manglikCancelled, false, "must not fabricate a cancellation");
  const res = calculateAshtakootMatch({ name: "Aarav", mode: "name" }, { name: "Riya", mode: "nakshatra", nakshatraIndex: 3 }, "en");
  assert.equal(res.manglikAssessed, false);
  const birth = computePersonChart({ name: "X", mode: "birth", dob: "1995-03-10", time: "10:30" });
  assert.equal(birth.manglikKnown, true);
});

test("computePersonChart rejects out-of-range coordinates and timezone offsets", async () => {
  const { computePersonChart } = await import("./match.ts");
  const ok = { mode: "birth" as const, name: "X", dob: "1995-03-10", time: "10:30" };
  assert.doesNotThrow(() => computePersonChart({ ...ok, lat: 19.07, lng: 72.87, tzOffsetHours: 5.5 }));
  assert.throws(() => computePersonChart({ ...ok, lat: 91 }), /latitude/);
  assert.throws(() => computePersonChart({ ...ok, lng: -181 }), /longitude/);
  assert.throws(() => computePersonChart({ ...ok, tzOffsetHours: 1e9 }), /timezone/);
  assert.throws(() => computePersonChart({ ...ok, lat: 1e308 }), /latitude/);
});
