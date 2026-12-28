import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createIndiaLocationIndex,
  type IndiaLocationTuple,
  type WorldLocationTuple,
} from "./india-locations.ts";

const indiaTuples = JSON.parse(
  readFileSync(new URL("../../public/data/india-locations.json", import.meta.url), "utf8")
) as IndiaLocationTuple[];

const worldTuples = JSON.parse(
  readFileSync(new URL("../../public/data/world-locations.json", import.meta.url), "utf8")
) as WorldLocationTuple[];

const idx = createIndiaLocationIndex(indiaTuples, worldTuples);

test("india-locations.json contains 7,000+ Indian cities & towns across all 36 states/UTs", () => {
  assert.ok(indiaTuples.length >= 7000, `expected >= 7000 locations, got ${indiaTuples.length}`);
  const states = new Set(indiaTuples.map((t) => t[1]));
  assert.equal(states.size, 36);
});

test("world-locations.json adds 3,000+ international cities across 200+ countries with accurate UTC offsets", () => {
  assert.ok(worldTuples.length >= 3000, `expected >= 3000 world locations, got ${worldTuples.length}`);
  assert.ok(idx.countryCount >= 200, `expected >= 200 countries, got ${idx.countryCount}`);

  const london = idx.search("London", 1)[0]!;
  assert.equal(london.country, "United Kingdom");
  assert.equal(london.tzOffsetHours, 0);

  const dubai = idx.search("Dubai", 1)[0]!;
  assert.equal(dubai.country, "UAE");
  assert.equal(dubai.tzOffsetHours, 4);

  const kathmandu = idx.search("Kathmandu", 1)[0]!;
  assert.equal(kathmandu.country, "Nepal");
  assert.equal(kathmandu.tzOffsetHours, 5.75);

  const sydney = idx.search("Sydney", 1)[0]!;
  assert.equal(sydney.country, "Australia");
  assert.ok(sydney.tzOffsetHours >= 10 && sydney.tzOffsetHours <= 11);

  const toronto = idx.search("Toronto", 1)[0]!;
  assert.equal(toronto.country, "Canada");
  assert.equal(toronto.tzOffsetHours, -5);
});

test("cascading Country -> State -> City directory returns India first and valid nested lists", () => {
  const countries = idx.getCountries();
  assert.equal(countries[0], "India");
  assert.ok(countries.includes("United States"));
  assert.ok(countries.includes("United Kingdom"));

  const usStates = idx.getStates("United States");
  assert.ok(usStates.includes("New Jersey"));
  assert.ok(usStates.includes("California"));

  const njCities = idx.getCities("United States", "New Jersey");
  assert.ok(njCities.some((c) => c.name === "Edison"));

  const haryanaCities = idx.getCities("India", "Haryana");
  assert.ok(haryanaCities.some((c) => c.name === "Ballabhgarh"));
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
});
