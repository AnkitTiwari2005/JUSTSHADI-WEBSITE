import assert from "node:assert/strict";
import test from "node:test";
import { lahiriAyanamsa, normDeg, siderealMarsLongitude, tropicalMarsLongitude } from "./astronomy.ts";

// Reference geocentric apparent tropical longitudes of Mars (ecliptic of date), generated with astronomy-engine.
const MARS_REFERENCE: { jd: number; lon: number }[] = [
  { jd: 2435168.75, lon: 32.673 },
  { jd: 2441641.0625, lon: 212.405 },
  { jd: 2445885.59375, lon: 223.036 },
  { jd: 2449015.28125, lon: 100.915 },
  { jd: 2452161.88125, lon: 270.327 },
  { jd: 2455197.47917, lon: 138.821 },
  { jd: 2457894.66667, lon: 80.29 },
  { jd: 2461388.70833, lon: 156.269 },
  { jd: 2465644.0, lon: 163.44 },
];

const angDiff = (a: number, b: number) => {
  const d = normDeg(a - b);
  return d > 180 ? 360 - d : d;
};

test("Mars longitude matches an independent ephemeris within 0.15 deg (1955-2038)", () => {
  for (const r of MARS_REFERENCE) {
    const err = angDiff(tropicalMarsLongitude(r.jd), r.lon);
    assert.ok(err < 0.15, `JD ${r.jd}: error ${err.toFixed(3)} deg`);
  }
});

test("sidereal Mars = tropical Mars minus Lahiri ayanamsa", () => {
  const jd = 2461388.70833;
  assert.ok(angDiff(siderealMarsLongitude(jd), normDeg(tropicalMarsLongitude(jd) - lahiriAyanamsa(jd))) < 1e-9);
});

test("Mars longitude is finite and continuous across a retrograde loop", () => {
  // Mars was retrograde around late 2022: longitude must move backwards for a stretch without jumps.
  let prev = tropicalMarsLongitude(2459900);
  let backward = 0;
  for (let jd = 2459901; jd < 2459990; jd++) {
    const cur = tropicalMarsLongitude(jd);
    const step = ((cur - prev + 540) % 360) - 180;
    assert.ok(Math.abs(step) < 2, "no discontinuity");
    if (step < 0) backward++;
    prev = cur;
  }
  assert.ok(backward > 20, "retrograde motion should be detected");
});
