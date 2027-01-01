import test from "node:test";
import assert from "node:assert/strict";
import { publicName, publicNameParts } from "./public-name.ts";

test("shows the first initial and the whole surname", () => {
  assert.equal(publicName("Ankit", "Tiwari"), "A. Tiwari");
  assert.equal(publicName("  ankit ", " tiwari "), "A. Tiwari");
  assert.equal(publicName("Ankit Kumar", "Tiwari"), "A. Tiwari");
  assert.equal(publicName("Neha", "Kumar Sharma"), "N. Kumar Sharma");
  assert.equal(publicName("Dr. Priya", "Jain"), "P. Jain");
});

test("never shows a whole first name, even when the surname box is empty", () => {
  assert.equal(publicName("Ankit Tiwari", ""), "A. Tiwari");
  assert.equal(publicName("Ankit", null), "A.");
  assert.equal(publicName("", "Tiwari"), "Tiwari");
  assert.equal(publicName("", ""), "Member");
});

test("keeps a Hindi first letter whole", () => {
  assert.equal(publicName("अंकित", "तिवारी"), "अं. तिवारी");
  assert.equal(publicName("प्रिया", "शर्मा"), "प्रि. शर्मा");
  assert.equal(publicName("श्रीमती सीता", "वर्मा"), "सी. वर्मा");
  assert.equal(publicName("श्वेता", "गुप्ता"), "श्वे. गुप्ता");
});

test("running the result through again changes nothing", () => {
  for (const [first, last] of [["Ankit", "Tiwari"], ["प्रिया", "शर्मा"], ["Ankit", ""]] as const) {
    const parts = publicNameParts(first, last);
    assert.equal(publicName(parts.initial, parts.surname), publicName(first, last));
  }
});
