import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { LeadEnquirySchema, Stage1PhysicalCulturalSchema, Stage2CareerSchema, Stage3HoroscopeSchema } from "./index.ts";

const first = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;
const stage2 = { educationTier: "masters", educationDetail: "MBA", professionSector: "Finance", occupationTitle: "Manager" };

test("default validation messages keep their plain wording", () => {
  const body = { heightCm: 170, weightKg: 60, bodyType: "slim", ownGotra: "Garg", maritalStatus: "never_married" };
  assert.equal(first(Stage1PhysicalCulturalSchema.safeParse({ ...body, heightCm: undefined })), "Required");
  assert.equal(first(Stage1PhysicalCulturalSchema.safeParse({ ...body, heightCm: 10 })), "Number must be greater than or equal to 120");
  assert.equal(first(Stage1PhysicalCulturalSchema.safeParse({ ...body, heightCm: 170.5 })), "Expected integer, received float");
  assert.equal(first(Stage2CareerSchema.safeParse({ ...stage2, educationDetail: "x" })), "String must contain at least 2 character(s)");
  assert.equal(first(Stage2CareerSchema.safeParse({ ...stage2, educationTier: "phd" })), "Invalid enum value. Expected 'doctorate' | 'md_ms' | 'ca_cs_cma' | 'iit_iim' | 'masters' | 'bachelors' | 'diploma' | 'other', received 'phd'");
});

test("messages written on a schema win over the defaults", () => {
  assert.equal(first(LeadEnquirySchema.safeParse({ source: "contact", name: "Asha", mobile: "9876543210" })), "Please confirm you agree to our Privacy Policy.");
  assert.equal(first(Stage3HoroscopeSchema.safeParse({ birthPlace: "Delhi", birthLat: 200, birthLng: 0, birthTz: 5.5, manglikStatus: "manglik" })), "Number must be less than or equal to 90");
});

test("zod is on a release with the memory-exhaustion fix", () => {
  const [major, minor, patch] = (z.core.version ? [z.core.version.major, z.core.version.minor, z.core.version.patch] : [0, 0, 0]) as number[];
  assert.ok(major! > 4 || (major === 4 && (minor! > 6 || (minor === 6 && patch! >= 6))), `zod ${major}.${minor}.${patch}`);
});
