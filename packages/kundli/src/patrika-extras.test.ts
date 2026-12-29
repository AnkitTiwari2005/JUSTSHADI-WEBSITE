import assert from "node:assert/strict";
import test from "node:test";
import {
  computeAvakahadaExtras,
  computeCompletePersonReport,
  computeDeepPanchang,
  computeExtraFaladesh,
  computeJaiminiKarakas,
  computeOuterPlanets,
  computeShubhVichar,
} from "./index.ts";

test("patrika extras compute outer planets, Jaimini Karakas, Deep Panchang, Shubh, and 5 Faladesh themes cleanly", () => {
  const report = computeCompletePersonReport({
    name: "Sample Chart",
    mode: "birth",
    dob: "1993-08-20",
    time: "14:15",
    timeUnknown: false,
    place: "New Delhi, Delhi",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
    ayanamsa: "lahiri",
    rahuMode: "true",
    gender: "male",
  });

  const outer = computeOuterPlanets(report);
  assert.equal(outer.length, 3);
  assert.deepEqual(outer.map((o) => o.key), ["Uranus", "Neptune", "Pluto"]);
  for (const op of outer) {
    assert.ok(op.signIndex >= 0 && op.signIndex < 12);
    assert.ok(op.pada >= 1 && op.pada <= 4);
    assert.ok(op.house >= 1 && op.house <= 12);
  }

  const jk = computeJaiminiKarakas(report);
  assert.equal(jk.karakas.length, 7);
  assert.equal(jk.karakas[0]!.code, "AK");
  assert.equal(jk.karakas[6]!.code, "DK");
  for (let i = 0; i < 6; i++) {
    assert.ok(jk.karakas[i]!.degreeInSign >= jk.karakas[i + 1]!.degreeInSign);
  }
  assert.ok(jk.karakamshaSignIndex >= 0 && jk.karakamshaSignIndex < 12);

  const av = computeAvakahadaExtras(report);
  assert.ok(av.vargaEn && av.vargaHi && av.yunjaEn && av.hansakEn && av.rashiPayaEn && av.nakshatraPayaEn);

  const dp = computeDeepPanchang(report, "en", "male");
  assert.equal(dp.stdMeridian, "82°30'E");
  assert.match(dp.lmtCorrection, /^[+-]\d{2}:\d{2}$/);
  assert.match(dp.equationOfTime, /^[+-]\d{2}:\d{2}$/);
  assert.match(dp.localSiderealTime, /^\d{2}:\d{2}:\d{2}$/);
  assert.match(dp.tithiEnd, /^\d{2,}:\d{2}:\d{2}$/);
  assert.match(dp.nakshatraEnd, /^\d{2,}:\d{2}:\d{2}$/);
  assert.match(dp.yogaEnd, /^\d{2,}:\d{2}:\d{2}$/);
  assert.match(dp.karanaEnd, /^\d{2,}:\d{2}:\d{2}$/);
  assert.ok(dp.ayanaEn && dp.golaEn && dp.rituEn && dp.genderEn === "Male");

  const dpHi = computeDeepPanchang(report, "hi", "female");
  assert.equal(dpHi.genderHi, "स्त्री");
  assert.equal(dpHi.stdMeridian, "82°30' पूर्व");

  const shubh = computeShubhVichar(report);
  assert.ok(shubh.luckyDaysGeneral.en && shubh.luckyDaysGeneral.hi && shubh.gemstone.en && shubh.metal.en);

  const extra = computeExtraFaladesh(report);
  assert.equal(extra.length, 5);
  for (const b of extra) {
    assert.ok(b.title.en && b.title.hi && b.text.en && b.text.hi);
    assert.doesNotMatch(b.text.hi, /\b(?:1|2|3|4|6)वें/);
  }

  // Extended lifetime dashas & Sade Sati
  assert.equal(report.yogini.periods.length, 15);
  for (const yp of report.yogini.periods.slice(1)) assert.equal(yp.sub.length, 8);
  assert.equal(report.charaDasha.periods.length, 12);
  for (const cp of report.charaDasha.periods) assert.equal(cp.sub.length, 12);
  assert.ok(report.sadeSati.cycles.length >= 6, `Expected >=6 Sade Sati cycles, got ${report.sadeSati.cycles.length}`);
});
