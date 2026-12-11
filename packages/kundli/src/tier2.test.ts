import test from "node:test";
import assert from "node:assert/strict";
import { computeCompletePersonReport } from "./advanced.ts";
import {
  computeSudarshanChakra,
  computeVarshphalReport,
  computeWesternAspects,
} from "./tier2.ts";

test("computeSudarshanChakra maps Lagna, Moon, and Sun rings accurately across all 12 sectors", () => {
  const report = computeCompletePersonReport({
    name: "Rohan Sharma",
    mode: "birth",
    dob: "1993-08-20",
    time: "14:15",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
  });

  const sc = computeSudarshanChakra({
    planets: report.planets,
    lagnaSignIndex: report.lagnaSignIndex,
    moonSignIndex: report.avakahada.rashiIndex,
    sunSignIndex: report.planets[0]!.signIndex,
  });

  assert.equal(sc.sectors.length, 12);
  // Sector 1 (index 0) must anchor Lagna sign, Moon sign, and Sun sign simultaneously
  assert.equal(sc.sectors[0]!.lagna.signIndex, report.lagnaSignIndex);
  assert.equal(sc.sectors[0]!.moon.signIndex, report.avakahada.rashiIndex);
  assert.equal(sc.sectors[0]!.sun.signIndex, report.planets[0]!.signIndex);
  // Sum of planets across all 12 Lagna sectors must equal 9
  const totalInLagna = sc.sectors.reduce((s, sec) => s + sec.lagna.planets.length, 0);
  assert.equal(totalInLagna, 9);
  assert.ok(sc.marriageAxisHighlightsEn.length >= 1);
  assert.ok(sc.marriageAxisHighlightsHi.length >= 1);
});

test("computeWesternAspects finds geometric aspects and omits Rahu-Ketu permanent opposition", () => {
  const report = computeCompletePersonReport({
    name: "Ananya Verma",
    mode: "birth",
    dob: "1995-05-15",
    time: "10:30",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
  });

  const aspects = computeWesternAspects(report.planets);
  assert.ok(aspects.length >= 3);
  for (const row of aspects) {
    assert.ok(!(row.planet1 === "Rahu" && row.planet2 === "Ketu"));
    assert.ok(!(row.planet1 === "Ketu" && row.planet2 === "Rahu"));
    assert.ok(row.orbDeg <= 8);
    assert.ok(row.strengthPct >= 15 && row.strengthPct <= 100);
  }
  // Sorted tightly by orb ascending
  for (let i = 1; i < aspects.length; i++) {
    assert.ok(aspects[i]!.orbDeg >= aspects[i - 1]!.orbDeg);
  }
});

test("computeVarshphalReport locks Solar Return within <0.005° and handles Feb 29 leap birthdays", () => {
  const normalVarsh = computeVarshphalReport({
    dob: "1993-08-20",
    time: "14:15",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
    targetYear: 2026,
  });

  assert.equal(normalVarsh.targetYear, 2026);
  assert.equal(normalVarsh.completedAgeYears, 33);
  assert.ok(normalVarsh.solarMatchErrorDeg < 0.005);
  assert.ok(normalVarsh.munthaHouse >= 1 && normalVarsh.munthaHouse <= 12);
  const muddaDaysSum = normalVarsh.muddaDashas.reduce((s, m) => s + m.days, 0);
  assert.ok(muddaDaysSum > 360 && muddaDaysSum < 370);

  // Muntha progresses 1 sign forward in 2027 compared to 2026
  const nextVarsh = computeVarshphalReport({
    dob: "1993-08-20",
    time: "14:15",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
    targetYear: 2027,
  });
  assert.equal(nextVarsh.munthaSignIndex, (normalVarsh.munthaSignIndex + 1) % 12);

  // Feb 29 leap year birthday evaluated in a non-leap year (2025) and unknown birth time
  const leapVarsh = computeVarshphalReport({
    dob: "1996-02-29",
    timeUnknown: true,
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
    targetYear: 2025,
  });
  assert.equal(leapVarsh.timeUnknownWarning, true);
  assert.ok(leapVarsh.solarMatchErrorDeg < 0.005);
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(leapVarsh.varshaPraveshDate));
});
