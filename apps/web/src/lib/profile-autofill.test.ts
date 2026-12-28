import assert from "node:assert/strict";
import test from "node:test";
import {
  formatHeightCmToFeetInches,
  formatTime24To12,
  isUntouchedBiodataDraft,
  mapProfileToBiodata,
  mapProfileToKundli,
} from "./profile-autofill.ts";

test("formatHeightCmToFeetInches and formatTime24To12 format accurately", () => {
  assert.equal(formatHeightCmToFeetInches(178), `5'10" (178 cm)`);
  assert.equal(formatHeightCmToFeetInches(null), "");
  assert.equal(formatTime24To12("14:15"), "2:15 PM");
  assert.equal(formatTime24To12("00:30"), "12:30 AM");
  assert.equal(formatTime24To12("10:15 AM"), "10:15 AM");
});

test("mapProfileToBiodata uses Jain invocation for Jain members and picks primary approved photo", () => {
  const { fields, photoUrl } = mapProfileToBiodata(
    {
      firstName: "Neha",
      lastName: "Jain",
      dob: "1996-05-14",
      religion: "jain",
      communitySlug: "jain-digambar",
      subCaste: "Digambar Jain",
      ownGotra: "Oswal",
      maternalGotra: "Kothari",
      heightCm: 163,
      birthTime: "08:45",
      birthPlace: "Jaipur, Rajasthan",
      manglikStatus: "non_manglik",
      educationDetail: "CA",
      occupationTitle: "Senior Auditor",
      incomeBracketPersonal: "18lpa",
      citySlug: "rohini",
      stateSlug: "delhi",
      hobbies: ["reading", "classical music"],
    },
    { mobile: "+919811223344", email: "neha@example.com" },
    [
      { mediaType: "PHOTO", isPrimary: false, approvalStatus: "APPROVED", url: "/api/media/old" },
      { mediaType: "PHOTO", isPrimary: true, approvalStatus: "APPROVED", url: "/api/media/main" },
    ]
  );

  assert.equal(fields.invocation, "॥ णमो अरिहंताणं ॥");
  assert.equal(fields.fullName, "Neha Jain");
  assert.equal(fields.dob, "1996-05-14");
  assert.equal(fields.tob, "8:45 AM");
  assert.equal(fields.gotra, "Oswal · Maternal: Kothari");
  assert.equal(fields.contact, "+919811223344 · neha@example.com");
  assert.equal(fields.address, "Rohini, Delhi");
  assert.equal(photoUrl, "/api/media/main");
});

test("isUntouchedBiodataDraft identifies default sample draft vs edited member draft", () => {
  const defaults = {
    invocation: "॥ श्री गणेशाय नमः ॥",
    fullName: "Aarav Gupta",
    dob: "1997-04-12",
    tob: "10:15 AM",
    pob: "New Delhi, Delhi",
    height: "5'10\"",
    community: "Hindu · Agarwal",
    gotra: "Garg",
    rashi: "",
    manglik: "Non-Manglik",
    education: "",
    occupation: "",
    income: "",
    father: "Rajesh Gupta (Textile Business, Rohini)",
    mother: "",
    siblings: "",
    familyType: "",
    nativePlace: "",
    hobbies: "",
    expectations: "",
    contact: "",
    address: "",
  };
  assert.equal(isUntouchedBiodataDraft(defaults, defaults), true);
  assert.equal(isUntouchedBiodataDraft({ ...defaults, fullName: "Akshay Goel" }, defaults), false);
});

test("mapProfileToKundli keeps exact stored coordinates and falls back to city lookup cleanly", () => {
  const exact = mapProfileToKundli({
    firstName: "Arpit",
    lastName: "Jain",
    gender: "groom",
    dob: "1993-02-28",
    birthTime: "10:22",
    birthTimeUnknown: false,
    birthPlace: "Tri Nagar, Delhi",
    birthLat: 28.68,
    birthLng: 77.15,
    birthTz: 5.5,
  });
  assert.ok(exact);
  assert.equal(exact.name, "Arpit Jain");
  assert.equal(exact.gender, "male");
  assert.equal(exact.lat, 28.68);
  assert.equal(exact.timeUnknown, false);

  const fallback = mapProfileToKundli(
    {
      firstName: "Priya",
      lastName: "Sharma",
      gender: "bride",
      dob: "1998-07-04",
      birthPlace: "London",
    },
    () => ({
      id: "london",
      name: "London",
      state: "England",
      country: "United Kingdom",
      lat: 51.5074,
      lng: -0.1278,
      tzOffsetHours: 0,
      tzLabel: "UTC+00:00",
    })
  );
  assert.ok(fallback);
  assert.equal(fallback.gender, "female");
  assert.equal(fallback.timeUnknown, true);
  assert.equal(fallback.place, "London, England, United Kingdom");
  assert.equal(fallback.tzOffsetHours, 0);
});
