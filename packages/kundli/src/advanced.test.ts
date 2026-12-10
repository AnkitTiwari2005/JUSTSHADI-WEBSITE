import assert from "node:assert/strict";
import test from "node:test";
import {
  KUNDLI_CITIES,
  searchKundliCities,
  computePlanetaryState,
  convertGhatiPalToTime,
  convertVikramSamvatToGregorian,
  computeCompletePersonReport,
  calculateCompleteMatchReport,
  computeGocharSky,
  computeVivahMuhuratWindows,
} from "./index.ts";

test("KUNDLI_CITIES covers India & NRI hubs and searchKundliCities ranks accurately", () => {
  assert.ok(KUNDLI_CITIES.length >= 60);
  const res = searchKundliCities("Rohini");
  assert.equal(res[0]?.id, "new-delhi");
  const nri = searchKundliCities("Toronto");
  assert.equal(nri[0]?.tzOffsetHours, -5);
});

test("9-planet Sidereal Ephemeris distinguishes Lahiri vs Raman Ayanamsa & Mean vs True Rahu", () => {
  const lahiri = computePlanetaryState({
    dob: "1993-08-20",
    time: "14:15",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
    ayanamsa: "lahiri",
    rahuMode: "true",
  });
  const raman = computePlanetaryState({
    dob: "1993-08-20",
    time: "14:15",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
    ayanamsa: "raman",
    rahuMode: "mean",
  });

  assert.equal(lahiri.planets.length, 9);
  assert.ok(lahiri.ayanamsaDeg > raman.ayanamsaDeg);
  assert.ok(Math.abs(lahiri.ayanamsaDeg - raman.ayanamsaDeg - 1.4425) < 0.05);
  assert.notEqual(lahiri.planets[7]!.siderealLon, raman.planets[7]!.siderealLon);
  // 1993-08-20 Moon in Virgo (Kanya = 5)
  assert.equal(lahiri.planets[1]!.signNameEn, "Kanya");
  assert.equal(lahiri.planets[1]!.nakshatraNameEn, "Uttara Phalguni");
  assert.equal(lahiri.chalit.cusps.length, 12);
});

test("Ghati-Pal-Vipal and Vikram Samvat converters return plausible values", () => {
  const conv = convertGhatiPalToTime({
    dob: "1995-05-15",
    ghati: 12,
    pal: 30,
    vipal: 0,
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
  });
  assert.match(conv.time24, /^\d{2}:\d{2}$/);
  assert.match(conv.sunriseStr, /^\d{2}:\d{2} AM$/);

  const greg = convertVikramSamvatToGregorian({
    vikramYear: 2052,
    masaIndex: 1, // Vaishakha
    paksha: "Krishna",
    tithiDay: 1,
  });
  assert.match(greg, /^1995-\d{2}-\d{2}$/);
});

test("computeCompletePersonReport produces full Vargas, Ashtakavarga 337 bindus, Dashas & Sade Sati", () => {
  const report = computeCompletePersonReport({
    name: "Rohan",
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

  assert.equal(report.vargas.length, 12);
  assert.equal(report.vargas.find((v) => v.code === "D9")?.divisor, 9);
  assert.equal(report.ashtakavarga.grandTotal, 337);
  assert.equal(report.vimshottari.periods.length, 9);
  assert.equal(report.yogini.periods.length, 12);
  assert.equal(report.charaDasha.periods.length, 12);
  assert.ok(report.sadeSati.cycles.length >= 2);
  assert.ok(report.personalGochar.rows.length === 9);
  assert.ok(report.vivahWindows.length >= 40);
});

test("calculateCompleteMatchReport calculates 36 Guna, 10 Porutham, Dosha Parihara & Vivah Windows", () => {
  const match = calculateCompleteMatchReport(
    {
      name: "Rohan",
      mode: "birth",
      dob: "1993-08-20",
      time: "14:15",
      lat: 28.6139,
      lng: 77.209,
      tzOffsetHours: 5.5,
      ayanamsa: "lahiri",
      rahuMode: "true",
    },
    {
      name: "Ananya",
      mode: "birth",
      dob: "1995-05-15",
      time: "10:30",
      lat: 28.6139,
      lng: 77.209,
      tzOffsetHours: 5.5,
      ayanamsa: "lahiri",
      rahuMode: "true",
    },
    "en"
  );

  assert.ok(match.baseMatch.totalScore >= 24 && match.baseMatch.totalScore <= 30);
  assert.equal(match.porutham.items.length, 10);
  assert.equal(match.doshaCards.length, 3);
  assert.ok(match.vivahWindows.length >= 40);

  const sky = computeGocharSky("2026-06-15", "lahiri", "true");
  assert.equal(sky.planets.length, 9);
  assert.ok(Object.keys(sky.nextIngress).length === 5);

  const windows = computeVivahMuhuratWindows(5, 7, 12);
  assert.ok(windows.length >= 20);
});
