import assert from "node:assert/strict";
import test from "node:test";
import { BirthDetailsError, sanitizeManglikPerson, sanitizePerson } from "./mobile-birth-details.ts";

const birth = { name: "Rahul", dob: "1993-08-20", time: "14:15", place: "New Delhi, Delhi" };
const refused = (input: unknown, pattern: RegExp) =>
  assert.throws(
    () => sanitizePerson(input, "Sample Chart", "male"),
    (err: unknown) => err instanceof BirthDetailsError && pattern.test(err.message)
  );

test("full birth details are accepted and the place is looked up from the city list", () => {
  const person = sanitizePerson(birth, "Sample Chart", "male");
  assert.equal(person.dob, "1993-08-20");
  assert.equal(person.time, "14:15");
  assert.ok(person.lat !== undefined && person.lng !== undefined);
});

test("NRI place strings like 'London, United Kingdom' resolve coordinates and DST zone cleanly", () => {
  const london = sanitizePerson(
    { name: "Rohan", dob: "1994-07-10", time: "10:15", place: "London, United Kingdom" },
    "Sample Chart",
    "male"
  );
  assert.equal(london.tzName, "Europe/London");
  assert.ok(london.lat !== undefined && london.lng !== undefined);
});

test("missing or impossible birth details are refused, never filled in", () => {
  refused({ ...birth, dob: "" }, /date of birth/i);
  refused({ ...birth, dob: "1993-02-31" }, /does not exist/i);
  refused({ ...birth, time: "" }, /birth time/i);
  refused({ ...birth, place: "Nowhereville" }, /birth place/i);
  refused({}, /birth place/i);
  refused({ mode: "nakshatra" }, /nakshatra/i);
  refused({ mode: "name" }, /name/i);
});

test("the Manglik check is not made from a name or star alone", () => {
  assert.throws(() => sanitizeManglikPerson({ mode: "name", name: "Aarav" }, "x"), BirthDetailsError);
  assert.throws(() => sanitizeManglikPerson({ mode: "nakshatra", nakshatraIndex: 3 }, "x"), BirthDetailsError);
  assert.equal(sanitizeManglikPerson(birth, "x").mode, "birth");
});
