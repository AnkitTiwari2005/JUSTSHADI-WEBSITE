import assert from "node:assert/strict";
import test from "node:test";
import {
  computeAvakahadaExtras,
  computeBaladiAvastha,
  computeCompletePersonReport,
  computeDeepPanchang,
  computeExtraFaladesh,
  computeGocharSky,
  computeJaiminiKarakas,
  computeJaiminiPaddhati,
  computeOuterPlanets,
  computePlanetaryState,
  computeShubhVichar,
  getJaiminiRashiAspects,
  nowIstDateTime,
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

test("True Node (Rahu/Ketu), Gochar, Outer Planets, Lunar Masa & Baladi Avastha match JPL/classical references", () => {
  // 2026-12-29 00:00 UTC: Swiss Ephemeris True Node = 21°27' Aqu (321.45° trop, Makara ~27°13' sid)
  const dec2026 = computePlanetaryState({
    dob: "2026-12-29",
    time: "00:00",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 0,
    ayanamsa: "lahiri",
    rahuMode: "true",
  });
  const rahu2026 = dec2026.planets[7]!;
  const ketu2026 = dec2026.planets[8]!;
  assert.equal(rahu2026.signNameEn, "Makara");
  assert.equal(ketu2026.signNameEn, "Karka");
  assert.ok(Math.abs(rahu2026.tropicalLon - 321.446) < 0.08, `True Node trop got ${rahu2026.tropicalLon}`);

  // Gochar on 2026-12-29 must place Rahu in Makara & Ketu in Karka (not Kumbha/Simha)
  const sky2026 = computeGocharSky("2026-12-29", "lahiri", "true");
  assert.equal(sky2026.planets[7]!.signNameEn, "Makara");
  assert.equal(sky2026.planets[8]!.signNameEn, "Karka");
  assert.equal(sky2026.time, "12:00");

  // Live Gochar uses IST wall-clock date + HH:MM
  const liveSky = computeGocharSky(undefined, "lahiri", "true");
  const ist = nowIstDateTime();
  assert.equal(liveSky.date, ist.date);
  assert.match(liveSky.time, /^\d{2}:\d{2}$/);

  // 2022-03-15 06:44 IST (Priyansh reference PDF): Phalguna Shukla Dwadashi, VS 2078, Shaka 1943
  const priyansh = computeCompletePersonReport({
    name: "Priyansh",
    mode: "birth",
    dob: "2022-03-15",
    time: "06:44",
    lat: 22.8,
    lng: 86.1833,
    tzOffsetHours: 5.5,
    ayanamsa: "lahiri",
    rahuMode: "true",
    gender: "male",
  });
  assert.equal(priyansh.panchang.masaAmantaEn, "Phalguna");
  assert.equal(priyansh.panchang.masaPurnimantaEn, "Phalguna");
  assert.equal(priyansh.panchang.vikramSamvat, 2078);
  assert.equal(priyansh.panchang.shakaSamvat, 1943);
  assert.ok(Math.abs(priyansh.planets[7]!.tropicalLon - 54.502) < 0.08, `Priyansh node got ${priyansh.planets[7]!.tropicalLon}`);

  // Outer planets include J2000->date precession: Uranus ~17°56' Ari, Neptune ~28°46' Aqu, Pluto ~03°56' Cap
  const outer = computeOuterPlanets(priyansh);
  assert.equal(outer[0]!.signNameEn, "Mesha");
  assert.ok(Math.abs(parseFloat(outer[0]!.dms) - 17.9) < 1.0);
  assert.equal(outer[1]!.signNameEn, "Kumbha");
  assert.ok(outer[0]!.avasthaEn && outer[0]!.avasthaHi);

  // 2026-12-29 Panchang: Amanta Margashirsha, Purnimanta Pausha, VS 2083, Shaka 1948
  const todayReport = computeCompletePersonReport({
    name: "Check",
    mode: "birth",
    dob: "2026-12-29",
    time: "16:52",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
    ayanamsa: "lahiri",
    rahuMode: "true",
    gender: "male",
  });
  assert.equal(todayReport.panchang.masaAmantaEn, "Margashirsha");
  assert.equal(todayReport.panchang.masaPurnimantaEn, "Pausha");
  assert.equal(todayReport.panchang.vikramSamvat, 2083);
  assert.equal(todayReport.panchang.shakaSamvat, 1948);

  // Classical BPHS Baladi Avastha: odd ascending, even reversed
  assert.equal(computeBaladiAvastha(0, 2).en, "Bal");
  assert.equal(computeBaladiAvastha(0, 8).en, "Kumar");
  assert.equal(computeBaladiAvastha(0, 15).en, "Yuva");
  assert.equal(computeBaladiAvastha(0, 21).en, "Vriddha");
  assert.equal(computeBaladiAvastha(0, 28).en, "Mrit");
  assert.equal(computeBaladiAvastha(1, 2).en, "Mrit");
  assert.equal(computeBaladiAvastha(1, 8).en, "Vriddha");
  assert.equal(computeBaladiAvastha(1, 15).en, "Yuva");
  assert.equal(computeBaladiAvastha(1, 21).en, "Kumar");
  assert.equal(computeBaladiAvastha(1, 28).en, "Bal");
});

test("Graha Maitri 3 matrices & Jaimini Paddhati (Arudha, Exception Rule, Karakamsha, Swansh, UL, Rashi Drishti) compute accurately", () => {
  const report = computeCompletePersonReport({
    name: "Sample",
    mode: "birth",
    dob: "1993-08-20",
    time: "14:15",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
    ayanamsa: "lahiri",
    rahuMode: "true",
    gender: "male",
  });

  // 3 Graha Maitri matrices
  assert.equal(report.grahaMaitri.naturalMatrix.length, 7);
  assert.equal(report.grahaMaitri.temporaryMatrix.length, 7);
  assert.equal(report.grahaMaitri.compoundMatrix.length, 7);
  // Diagonal is always "—"
  for (let i = 0; i < 7; i++) {
    assert.equal(report.grahaMaitri.naturalMatrix[i]!.relations[i], "—");
    assert.equal(report.grahaMaitri.temporaryMatrix[i]!.relations[i], "—");
    assert.equal(report.grahaMaitri.compoundMatrix[i]!.relations[i], "—");
  }

  // Jaimini Rashi Drishti textbook checks:
  // Aries (0, movable) aspects Leo (4), Scorpio (7), Aquarius (10) — NOT adjacent Taurus (1)
  assert.deepEqual(getJaiminiRashiAspects(0), [4, 7, 10]);
  // Taurus (1, fixed) aspects Cancer (3), Libra (6), Capricorn (9) — NOT adjacent Aries (0)
  assert.deepEqual(getJaiminiRashiAspects(1), [3, 6, 9]);
  // Gemini (2, dual) aspects Virgo (5), Sagittarius (8), Pisces (11)
  assert.deepEqual(getJaiminiRashiAspects(2), [5, 8, 11]);

  // Complete Jaimini Paddhati payload
  const jp = computeJaiminiPaddhati(report);
  assert.equal(jp.arudhaPadas.length, 12);
  assert.equal(jp.arudhaPadas[0]!.code, "AL");
  assert.equal(jp.arudhaPadas[11]!.code, "UL");
  // Classical exception: no Arudha pada may land in its own house (1st) or 7th from it
  for (const ap of jp.arudhaPadas) {
    assert.notEqual(ap.padaSignIndex, ap.houseSignIndex, `${ap.code} cannot fall in 1st from house`);
    assert.notEqual(ap.padaSignIndex, (ap.houseSignIndex + 6) % 12, `${ap.code} cannot fall in 7th from house`);
  }
  assert.equal(jp.drishtiRows.length, 6);
  assert.equal(jp.specialPoints.length, 8);
  assert.equal(jp.specialPoints.find((p) => p.code === "HL")?.signIndex !== null, true);
  assert.equal(jp.specialPoints.find((p) => p.code === "GL")?.signIndex !== null, true);
  assert.equal(jp.specialPoints.find((p) => p.code === "BL")?.signIndex !== null, true);
});
