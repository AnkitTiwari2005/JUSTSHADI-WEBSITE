import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computePlanetaryState } from "./ephemeris.ts";
import { calculateAshtakootMatch, type KundliPersonInput } from "./match.ts";

/** Small deterministic generator, so a failure can always be reproduced. */
function random(seed: number) {
  let x = seed;
  return () => ((x = (x * 48271) % 2147483647) / 2147483647);
}

const birth = (dob: string, time: string, lat = 28.6139, lng = 77.209): KundliPersonInput => ({ name: "t", mode: "birth", dob, time, lat, lng, tzOffsetHours: 5.5 });

function compare(person: KundliPersonInput) {
  const chart = computePlanetaryState({ dob: person.dob!, time: person.time, lat: person.lat, lng: person.lng, tzOffsetHours: 5.5 });
  const lon = (key: string) => chart.planets.find((p) => p.key === key)!.siderealLon;
  const match = calculateAshtakootMatch(person, person).groomSummary;
  const where = `${person.dob} ${person.time}`;
  assert.ok(Math.abs(match.moonDeg - lon("Moon")) < 0.01, `Moon ${where}: ${match.moonDeg} vs ${lon("Moon")}`);
  assert.equal(match.nakshatra.index, Math.floor(lon("Moon") / (360 / 27)), `nakshatra ${where}`);
  assert.equal(match.rashi.index, Math.floor(lon("Moon") / 30), `rashi ${where}`);
}

describe("matching and the birth chart use the same sky", () => {
  it("the audited case (25 Sep 1993, 17:00 IST) lands in the chart's nakshatra", () => {
    compare(birth("1993-09-25", "17:00"));
    assert.equal(calculateAshtakootMatch(birth("1993-09-25", "17:00"), birth("1993-09-25", "17:00")).groomSummary.nakshatra.index, 20);
  });
  it("agrees for 2,000 births between 1945 and 2029", () => {
    const r = random(20261222);
    const two = (n: number) => String(n).padStart(2, "0");
    for (let i = 0; i < 2000; i++) {
      const dob = `${1945 + Math.floor(r() * 85)}-${two(1 + Math.floor(r() * 12))}-${two(1 + Math.floor(r() * 28))}`;
      compare(birth(dob, `${two(Math.floor(r() * 24))}:${two(Math.floor(r() * 60))}`, 8 + r() * 25, 69 + r() * 25));
    }
  });
});
