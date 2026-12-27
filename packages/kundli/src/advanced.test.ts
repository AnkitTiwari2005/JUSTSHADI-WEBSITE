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

test("the printed dasha covers exactly 120 years from birth, with every planet's sub-periods in full", () => {
  const day = 86400000;
  for (let i = 0; i < 50; i++) {
    const dob = `${1950 + i}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`;
    const { periods, returning } = computeCompletePersonReport({
      name: "T", mode: "birth", dob, time: `${String((i * 7) % 24).padStart(2, "0")}:30`, lat: 28.6, lng: 77.2, tzOffsetHours: 5.5,
    }).vimshottari;
    const life = [...periods, returning];

    assert.equal(life[0]!.startDate, dob);
    assert.equal(returning.lord, periods[0]!.lord);
    const years = (Date.parse(returning.endDate) - Date.parse(dob)) / day / 365.2425;
    assert.ok(Math.abs(years - 120) < 0.01, `${dob}: ${years}`);

    life.forEach((p, n) => {
      if (n) assert.equal(p.startDate, life[n - 1]!.endDate, `${dob}: gap before period ${n}`);
      assert.ok(p.antardashas.length >= 1);
      assert.equal(p.antardashas[0]!.startDate, p.startDate);
      assert.equal(p.antardashas.at(-1)!.endDate, p.endDate);
      p.antardashas.forEach((a, k) => {
        assert.ok(a.startDate <= a.endDate);
        if (k) assert.equal(a.startDate, p.antardashas[k - 1]!.endDate);
      });
    });
    // Seven or so of the middle periods are whole; the first and its return share one set of nine.
    for (const p of periods.slice(1)) assert.equal(p.antardashas.length, 9);
    const shared = new Set([...periods[0]!.antardashas, ...returning.antardashas].map((a) => a.lord));
    assert.equal(shared.size, 9);
    assert.ok(periods[0]!.antardashas.length + returning.antardashas.length <= 10);
  }
});
