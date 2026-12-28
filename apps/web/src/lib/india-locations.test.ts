import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createIndiaLocationIndex, type IndiaLocationTuple } from "./india-locations.ts";

const tuples = JSON.parse(
  readFileSync(new URL("../../public/data/india-locations.json", import.meta.url), "utf8")
) as IndiaLocationTuple[];

const idx = createIndiaLocationIndex(tuples);

test("india-locations.json contains 7,000+ Indian cities & towns across all 36 states/UTs", () => {
  assert.ok(tuples.length >= 7000, `expected >= 7000 locations, got ${tuples.length}`);
  const states = new Set(tuples.map((t) => t[1]));
  assert.equal(states.size, 36);
});

test("exact town coordinates resolve independently (not aliased to distant metros)", () => {
  const jamshedpur = idx.search("Jamshedpur", 1)[0]!;
  assert.equal(jamshedpur.name, "Jamshedpur");
  assert.equal(jamshedpur.state, "Jharkhand");
  assert.ok(Math.abs(jamshedpur.lat - 22.8) < 0.15, `unexpected Jamshedpur lat ${jamshedpur.lat}`);

  const haridwar = idx.search("Haridwar", 1)[0]!;
  assert.equal(haridwar.name, "Haridwar");
  assert.equal(haridwar.state, "Uttarakhand");
  assert.ok(Math.abs(haridwar.lat - 29.95) < 0.15);

  const ballabhgarh = idx.search("Ballabhgarh", 1)[0]!;
  assert.equal(ballabhgarh.name, "Ballabhgarh");
  assert.equal(ballabhgarh.state, "Haryana");

  const gohana = idx.search("Gohana", 1)[0]!;
  assert.equal(gohana.name, "Gohana");

  const jhalawar = idx.search("Jhalawar", 1)[0]!;
  assert.equal(jhalawar.name, "Jhalawar");
});

test("aliases, multi-token queries, and NRI cities all rank cleanly", () => {
  assert.equal(idx.search("Darjeeling", 1)[0]!.name, "Darjeeling");
  assert.equal(idx.search("Panaji", 1)[0]!.name, "Panaji");
  assert.equal(idx.search("Panjim", 1)[0]!.name, "Panaji");
  assert.equal(idx.search("Banaras", 1)[0]!.name, "Varanasi");
  assert.equal(idx.search("Allahabad", 1)[0]!.name, "Prayagraj");
  assert.equal(idx.search("Rohini", 1)[0]!.name, "Rohini");
  assert.equal(idx.search("rohini delhi", 1)[0]!.name, "Rohini");
  assert.equal(idx.search("Toronto", 1)[0]!.name, "Toronto");
});
