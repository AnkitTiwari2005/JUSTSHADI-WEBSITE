import assert from "node:assert/strict";
import test from "node:test";
import {
  computeAvakahadaExtras,
  computeBaladiAvastha,
  computeCompletePersonReport,
  computeDeepPanchang,
  computeExtraFaladesh,
  computeGocharSky,
  computeGrahaDrishtiMatrix,
  computeJaiminiKarakas,
  computeJaiminiPaddhati,
  computeKpSystem,
  computeOuterPlanets,
  computePlanetaryState,
  computeShubhVichar,
  computeTrikonaRatnas,
  computeTwelveBhavaFaladesh,
  getJaiminiRashiAspects,
  GANDAMOOL_NAKSHATRAS,
  NAKSHATRA_FALADESH_27,
  NAKSHATRAS,
  nowIstDateTime,
  RASHI_LORDS,
  TRIKONA_RATNA_GUIDELINES,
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
  assert.equal(jk.karakas[0]!.codeHi, "आ.का.");
  assert.equal(jk.karakas[6]!.code, "DK");
  assert.equal(jk.karakas[6]!.codeHi, "दा.का.");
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
    assert.doesNotMatch(ap.labelHi, /[A-Za-z]/, `Arudha Pada Hindi label ${ap.labelHi} must not contain Latin letters`);
  }
  assert.equal(jp.drishtiRows.length, 6);
  for (const dr of jp.drishtiRows) {
    assert.doesNotMatch(dr.sourceLabelHi, /[A-Za-z]/, `Drishti Hindi label ${dr.sourceLabelHi} must not contain Latin letters`);
  }
  assert.equal(jp.specialPoints.length, 8);
  for (const sp of jp.specialPoints) {
    assert.doesNotMatch(sp.labelHi, /[A-Za-z]/, `Special point Hindi label ${sp.labelHi} must not contain Latin letters`);
  }
  assert.equal(jp.specialPoints.find((p) => p.code === "HL")?.signIndex !== null, true);
  assert.equal(jp.specialPoints.find((p) => p.code === "GL")?.signIndex !== null, true);
  assert.equal(jp.specialPoints.find((p) => p.code === "BL")?.signIndex !== null, true);
});

test("Trikona Ratnas, Parashari Graha Drishti (Virupas) & KP Placidus cusps match Parashara's Light reference", () => {
  // Exact chart from Parashara's Light 7.0.1 reference sheet (2042-12-29 15:51 IST, Delhi 28°40'N 77°13'E)
  const ref = computeCompletePersonReport({
    name: "Reference",
    mode: "birth",
    dob: "2042-12-29",
    time: "15:51",
    lat: 28 + 40 / 60,
    lng: 77 + 13 / 60,
    tzOffsetHours: 5.5,
    ayanamsa: "lahiri",
    rahuMode: "true",
    gender: "male",
  });

  // 1. Trikona Ratnas (1st, 5th, 9th lords; dignified copy free of medical/death claims)
  const ratnas = computeTrikonaRatnas(ref);
  assert.equal(ratnas.length, 3);
  assert.deepEqual(ratnas.map((r) => r.kind), ["jeevan", "punya", "bhagya"]);
  assert.deepEqual(ratnas.map((r) => r.houseNumber), [1, 5, 9]);
  assert.equal(ratnas[0]!.lordKey, RASHI_LORDS[ref.lagnaSignIndex]);
  assert.equal(ratnas[1]!.lordKey, RASHI_LORDS[(ref.lagnaSignIndex + 4) % 12]);
  assert.equal(ratnas[2]!.lordKey, RASHI_LORDS[(ref.lagnaSignIndex + 8) % 12]);
  for (const r of ratnas) {
    assert.ok(r.primaryEn && r.primaryHi && r.alternatesEn && r.alternatesHi && r.mantra.includes("ॐ"));
    assert.doesNotMatch(`${r.primaryEn} ${r.purposeEn} ${r.dayTimeEn}`, /\b(death|die|disease|cure|ghost|spirit|poison)\b/i);
  }
  assert.equal(TRIKONA_RATNA_GUIDELINES.en.length, 4);
  assert.equal(TRIKONA_RATNA_GUIDELINES.hi.length, 4);

  // 2. Graha Drishti 9x9 matrix (Virupas 0..60)
  const dm = computeGrahaDrishtiMatrix(ref);
  assert.equal(dm.cells.length, 9);
  for (let r = 0; r < 9; r++) {
    assert.equal(dm.cells[r]!.length, 9);
    assert.equal(dm.cells[r]![r]!.virupas, 0);
    for (let c = 0; c < 9; c++) {
      const cell = dm.cells[r]![c]!;
      assert.ok(cell.virupas >= 0 && cell.virupas <= 60);
      assert.ok(cell.pct >= 0 && cell.pct <= 100);
    }
  }
  // Photo #7 shows Mars casting 4/4 aspect on Moon (dist ~202° -> 8th special) & Saturn casting 44 virupas (~3/4–4/4, 3rd special) on Sun
  assert.equal(dm.cells[1]![2]!.fractionLabel, "4/4"); // Mars (2) -> Moon (1)
  assert.equal(dm.cells[0]![6]!.virupas, 44); // Saturn (6) -> Sun (0) matches Parashara's Light (44)
  assert.equal(dm.cells[0]![6]!.fractionLabel, "3/4");
  assert.ok(dm.cells[1]![6]!.virupas >= 52); // Saturn (6) -> Moon (1) 10th special

  // 3. KP Placidus cusps verified against Photo #8 (exact within 0.02° / ~1 arcminute!)
  const kp = computeKpSystem(ref);
  assert.equal(kp.planets.length, 13); // Lagna + 9 + 3 outer
  assert.equal(kp.cusps.length, 12);
  const expectedCusps: [number, string, string[]][] = [
    [30 + 20.55, "Vrishabha", ["Ve", "Mo", "Ve", "Ve"]], // Cusp 1: Taurus 20°33'02"
    [60 + 14.36, "Mithuna",   ["Me", "Ra", "Me", "Sa"]], // Cusp 2: Gemini 14°21'48"
    [90 + 7.63,  "Karka",     ["Mo", "Sa", "Ke", "Ma"]], // Cusp 3: Cancer 07°37'54"
    [120 + 3.96, "Simha",     ["Su", "Ke", "Mo", "Ra"]], // Cusp 4: Leo    03°57'43"
    [150 + 6.21, "Kanya",     ["Me", "Su", "Me", "Ra"]], // Cusp 5: Virgo  06°12'37"
    [180 + 13.80,"Tula",      ["Ve", "Ra", "Me", "Ra"]], // Cusp 6: Libra  13°48'07"
  ];
  for (let i = 0; i < expectedCusps.length; i++) {
    const [expLon, expSign, expLords] = expectedCusps[i]!;
    const got = kp.cusps[i]!;
    assert.equal(got.signEn, expSign, `Cusp ${i + 1} sign mismatch: got ${got.signEn} (${got.dms})`);
    assert.deepEqual(
      [got.signLordShortEn, got.starLordShortEn, got.subLordShortEn, got.subSubLordShortEn],
      expLords,
      `Cusp ${i + 1} KP lords mismatch`
    );
    let err = Math.abs(got.siderealLon - expLon);
    if (err > 180) err = 360 - err;
    assert.ok(err < 0.02, `Cusp ${i + 1} error ${err.toFixed(4)}° (got ${got.siderealLon.toFixed(4)}°, exp ${expLon.toFixed(4)}°)`);
  }

  // 4. 12 Bhava Faladesh & 27 Nakshatra Faladesh
  const bhavas = computeTwelveBhavaFaladesh(ref);
  assert.equal(bhavas.length, 12);
  for (let i = 0; i < 12; i++) {
    const b = bhavas[i]!;
    assert.equal(b.house, i + 1);
    assert.equal(b.lordKey, RASHI_LORDS[(ref.lagnaSignIndex + i) % 12]);
    assert.ok(b.readingEn.length > 40 && b.readingHi.length > 40);
    assert.doesNotMatch(`${b.readingEn} ${b.themeEn}`, /\b(death|die|lifespan|disease|widow|murder)\b/i);
  }
  assert.equal(NAKSHATRA_FALADESH_27.length, 27);
  for (let i = 0; i < 27; i++) {
    const n = NAKSHATRA_FALADESH_27[i]!;
    assert.equal(n.number, i + 1);
    assert.equal(n.nameEn, NAKSHATRAS[i]!.en);
    assert.equal(n.nameHi, NAKSHATRAS[i]!.hi);
    assert.ok(n.deityEn && n.deityHi && n.symbolEn && n.symbolHi && n.faladeshEn.length > 30 && n.faladeshHi.length > 30);
    assert.doesNotMatch(`${n.faladeshEn} ${n.natureEn}`, /\b(death|die|lifespan|disease|widow|murder)\b/i);
  }

  // 5. Gandamool 6 Nakshatras & 4-pada table
  assert.deepEqual(
    GANDAMOOL_NAKSHATRAS.map((g) => g.nakshatraIndex),
    [0, 8, 9, 17, 18, 26]
  );
  for (const gm of GANDAMOOL_NAKSHATRAS) {
    assert.equal(gm.padas.length, 4);
    for (const pd of gm.padas) {
      assert.ok(pd.en.length > 5 && pd.hi.length > 3);
      assert.doesNotMatch(pd.hi, /सावधानी/, "Gandamool Hindi labels must use traditional Jyotish terms");
      assert.doesNotMatch(pd.en, /\b(death|die|destroy|harm|evil|curse)\b/i);
    }
  }
});
