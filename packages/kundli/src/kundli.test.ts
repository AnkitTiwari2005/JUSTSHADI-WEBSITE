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

test("Jatin Jain x Aditi Jain matches authoritative 26/36 Ashtakoot Guna Milan with Bhakoot Parihara", async () => {
  const { calculateCompleteMatchReport } = await import("./advanced.ts");
  const groom = {
    name: "Jatin Jain",
    mode: "birth" as const,
    dob: "1996-10-21",
    time: "00:30",
    place: "Rohini, Delhi",
    lat: 28.7041,
    lng: 77.1025,
    tzOffsetHours: 5.5,
  };
  const bride = {
    name: "Aditi Jain",
    mode: "birth" as const,
    dob: "1997-11-16",
    time: "15:05",
    place: "Rohini, Delhi",
    lat: 28.7041,
    lng: 77.1025,
    tzOffsetHours: 5.5,
  };

  const full = calculateCompleteMatchReport(groom, bride, "en");
  const scores = Object.fromEntries(full.baseMatch.kootas.map((k) => [k.key, k.score]));

  assert.equal(full.groom.avakahada.rashiEn, "Makara");
  assert.equal(full.groom.avakahada.nakshatraEn, "Shravana");
  assert.equal(full.groom.avakahada.pada, 3);
  assert.equal(full.groom.avakahada.vashyaEn, "Jalachara");

  assert.equal(full.bride.avakahada.rashiEn, "Vrishabha");
  assert.equal(full.bride.avakahada.nakshatraEn, "Mrigashira");
  assert.equal(full.bride.avakahada.pada, 1);
  assert.equal(full.bride.avakahada.vashyaEn, "Chatushpada");

  assert.deepEqual(scores, {
    varna: 1,
    vashya: 1,
    tara: 3,
    yoni: 2,
    maitri: 5,
    gana: 6,
    bhakoot: 0,
    nadi: 8,
  });
  assert.equal(full.baseMatch.totalScore, 26);
  assert.equal(full.baseMatch.doshaSummary.bhakootDosha, true);
  assert.equal(full.baseMatch.doshaSummary.bhakootCancelled, true);

  const bhakootCard = full.doshaCards.find((c) => c.key === "bhakoot")!;
  assert.equal(bhakootCard.present, true);
  assert.equal(bhakootCard.cancelled, true);
  assert.ok(bhakootCard.summaryEn.includes("0/7"));
  assert.ok(!bhakootCard.summaryEn.includes("7/7"));
});

test("Classical Ashtakoot matrices: 14x14 Yoni, 15° Vashya split, asymmetric Gana, and uninflated Bhakoot/Nadi", async () => {
  const { YONI_MATRIX } = await import("./tables.ts");

  // 14x14 Yoni symmetry and diagonal = 4
  assert.equal(YONI_MATRIX.length, 14);
  for (let i = 0; i < 14; i++) {
    assert.equal(YONI_MATRIX[i]![i], 4);
    for (let j = 0; j < 14; j++) {
      assert.equal(YONI_MATRIX[i]![j], YONI_MATRIX[j]![i], `Yoni asymmetry at (${i},${j})`);
    }
  }

  // All 7 classical Mahavaira (0-point) Yoni pairs
  const enemies = [
    [0, 12],   // Horse (Ashwini) x Buffalo (Hasta)
    [1, 22],   // Elephant (Bharani) x Lion (Dhanishta)
    [2, 21],   // Sheep (Krittika) x Monkey (Shravana)
    [3, 20],   // Serpent (Rohini) x Mongoose (U.Ashadha)
    [5, 16],   // Dog (Ardra) x Deer (Anuradha)
    [6, 9],    // Cat (Punarvasu) x Rat (Magha)
    [11, 13],  // Cow (U.Phalguni) x Tiger (Chitra)
  ] as const;
  for (const [n1, n2] of enemies) {
    const res = calculateAshtakootMatch(
      { name: "G", mode: "nakshatra", nakshatraIndex: n1 },
      { name: "B", mode: "nakshatra", nakshatraIndex: n2 },
    );
    assert.equal(res.kootas.find((k) => k.key === "yoni")!.score, 0, `Expected 0 Yoni for ${n1}x${n2}`);
  }

  // Makara 15° Vashya split: U.Ashadha Pada 2 (<10° -> Chatushpada) vs Dhanishta Pada 1 (>23° -> Jalachara)
  const cap1stHalf = calculateAshtakootMatch(
    { name: "G", mode: "nakshatra", nakshatraIndex: 20, rashiIndex: 9, charan: 2 },
    { name: "B", mode: "nakshatra", nakshatraIndex: 3, rashiIndex: 1, charan: 2 }, // Vrishabha = Chatushpada
  );
  assert.equal(cap1stHalf.kootas.find((k) => k.key === "vashya")!.score, 2);

  const cap2ndHalf = calculateAshtakootMatch(
    { name: "G", mode: "nakshatra", nakshatraIndex: 22, rashiIndex: 9, charan: 1 },
    { name: "B", mode: "nakshatra", nakshatraIndex: 3, rashiIndex: 1, charan: 2 },
  );
  assert.equal(cap2ndHalf.kootas.find((k) => k.key === "vashya")!.score, 1);

  // Dhanu 1st half (Mula -> Manava) vs Kanya (Manava) = 2; vs Meena (Water) = 0.5
  const sag1stWater = calculateAshtakootMatch(
    { name: "G", mode: "nakshatra", nakshatraIndex: 18, rashiIndex: 8, charan: 2 },
    { name: "B", mode: "nakshatra", nakshatraIndex: 26, rashiIndex: 11, charan: 1 },
  );
  assert.equal(sag1stWater.kootas.find((k) => k.key === "vashya")!.score, 0.5);

  // Asymmetric Gana checks
  assert.equal(
    calculateAshtakootMatch(
      { name: "G", mode: "nakshatra", nakshatraIndex: 0 }, // Deva
      { name: "B", mode: "nakshatra", nakshatraIndex: 1 }, // Manushya
    ).kootas.find((k) => k.key === "gana")!.score,
    5,
  );
  assert.equal(
    calculateAshtakootMatch(
      { name: "G", mode: "nakshatra", nakshatraIndex: 1 }, // Manushya
      { name: "B", mode: "nakshatra", nakshatraIndex: 0 }, // Deva
    ).kootas.find((k) => k.key === "gana")!.score,
    6,
  );
  assert.equal(
    calculateAshtakootMatch(
      { name: "G", mode: "nakshatra", nakshatraIndex: 0 }, // Deva
      { name: "B", mode: "nakshatra", nakshatraIndex: 2 }, // Rakshasa
    ).kootas.find((k) => k.key === "gana")!.score,
    1,
  );
  assert.equal(
    calculateAshtakootMatch(
      { name: "G", mode: "nakshatra", nakshatraIndex: 2 }, // Rakshasa
      { name: "B", mode: "nakshatra", nakshatraIndex: 0 }, // Deva
    ).kootas.find((k) => k.key === "gana")!.score,
    0,
  );

  // Bhakoot 6/8 same-lord Mars (Mesha x Vrishchika): score must remain 0 while cancelled flag = true
  const b68 = calculateAshtakootMatch(
    { name: "G", mode: "nakshatra", nakshatraIndex: 0, rashiIndex: 0 }, // Mesha
    { name: "B", mode: "nakshatra", nakshatraIndex: 16, rashiIndex: 7 }, // Vrishchika
  );
  assert.equal(b68.kootas.find((k) => k.key === "bhakoot")!.score, 0);
  assert.equal(b68.doshaSummary.bhakootDosha, true);
  assert.equal(b68.doshaSummary.bhakootCancelled, true);

  // Nadi: Same Rashi (Kanya), different Nakshatra (U.Phalguni Pada 3 vs Hasta Pada 2), both Adi Nadi -> score = 0, cancelled = true
  const sameNadiDiffNak = calculateAshtakootMatch(
    { name: "G", mode: "nakshatra", nakshatraIndex: 11, rashiIndex: 5, charan: 3 },
    { name: "B", mode: "nakshatra", nakshatraIndex: 12, rashiIndex: 5, charan: 2 },
  );
  assert.equal(sameNadiDiffNak.kootas.find((k) => k.key === "nadi")!.score, 0);
  assert.equal(sameNadiDiffNak.doshaSummary.nadiDosha, true);
  assert.equal(sameNadiDiffNak.doshaSummary.nadiCancelled, true);
});
