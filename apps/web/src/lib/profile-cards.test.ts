import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guestEducationLabel, toGuestCard, toMemberCard } from "./profile-cards.ts";

// Every value that must not leave the server in a list is marked, so a leak shows up whatever key it travels under.
const full = {
  userId: "u1", displayName: "Asha K.", photoUrl: "/x.webp", gender: "bride", age: 27, heightLabel: "5'4\"", weightLabel: "SECRET-weight",
  cityLabel: "Delhi", communityLabel: "Agarwal", ownGotra: "Garg", maternalGotra: "Bansal", educationLabel: "Master's", professionLabel: "Teacher",
  dietLabel: "Pure Veg", manglikLabel: "Non-Manglik", familyLabel: "Joint Family", blueShieldVerified: true, officeBiodataVerified: false, isElite: false,
  prompts: [{ q: "q", a: "SECRET-prompt" }], hobbies: ["SECRET-hobby"],
  raw: { userId: "u1", maritalStatus: "SECRET-marital", physicalStatus: "SECRET-physical", childrenStatus: "SECRET-children", lastActiveDaysAgo: 3, gunaScoreOutOf36: 24 },
  bioShort: "SECRET-bio", videoUrl: "SECRET-video", incomePersonal: "SECRET-income", incomeFamily: "SECRET-income2",
  fatherOccupation: "SECRET-father", motherOccupation: "SECRET-mother", siblingsSummary: "SECRET-siblings",
  phoneUnlocked: "9000000000", employerUnlocked: "Acme", isShortlisted: true,
} as unknown as Parameters<typeof toGuestCard>[0];

describe("list card whitelists", () => {
  it("a guest card has no raw attributes, weight, free text, contact or detail-only fields", () => {
    const card = toGuestCard(full);
    const json = JSON.stringify(card);
    assert.doesNotMatch(json, /SECRET|9000000000|Acme/);
    for (const key of ["raw", "maritalStatus", "physicalStatus", "childrenStatus", "lastActiveDaysAgo", "isShortlisted"]) assert.equal(json.includes(`"${key}"`), false, key);
    assert.equal(card.gunaScoreOutOf36, 24);
  });
  it("a member card keeps card content and unlocked contact, but not what the view limit protects", () => {
    const card = toMemberCard(full);
    const json = JSON.stringify(card);
    assert.doesNotMatch(json, /SECRET-(bio|video|income|father|mother|siblings|marital|physical|children)/);
    assert.equal(card.phoneUnlocked, "9000000000");
    assert.equal(card.prompts.length, 1);
    assert.equal("raw" in card, false);
  });
  it("guests see the education level only", () => {
    assert.equal(guestEducationLabel("masters"), "Master's");
    assert.equal(guestEducationLabel("iit_iim"), "Premier Degree");
    assert.doesNotMatch(guestEducationLabel("iit_iim"), /·|University|College|Institute|IIT|IIM/i);
    assert.equal(guestEducationLabel(null), "Education not stated");
    assert.equal(guestEducationLabel("MBA, Delhi University"), "Graduate");
  });
});
