import assert from "node:assert/strict";
import test from "node:test";
import { parseBiodataText, parseBirthTimeAndPlace, parseDobFlexible, parseHeightToCm } from "./biodata-parser.ts";
import { mapParsedBiodataToForms } from "./biodata-tab-mapper.ts";

test("Manisha Bansal style: :- delimiters, no Name/Gender labels, 5,4 height, comma multi-phones, duplicate Family Occupation lines", () => {
  const sample = `
    BIO-DATA
    Manisha Bansal
    Date of Birth :- 15/06/1995
    Martial Status :- Divorce
    Height :- 5,4
    Complexion :- Fair
    Education :- BA (D.U)
    Occupation :- School Teacher

    FAMILY DETAILS
    Father Name :- Late Shri Guljari Lal Bansal
    Occupation :- Business Man
    Mother Name :- Smt. Madhu Bansal
    Occupation :- Housewife
    Elder Brother :- Ashish Bansal (Married)
    Occupation :- Property Dealer
    Native Place :- Ballabhgarh
    Permanent Address :- D-746, Chawla Colony,
    Ballabhgarh, Faridabad, Haryana
    Contact No :- 8562862823,
    7062444745
  `;
  const r = parseBiodataText(sample, { filenameHint: "Manisha Bansal Ballabhgarh.pdf" });
  assert.equal(r.firstName, "Manisha");
  assert.equal(r.lastName, "Bansal");
  assert.equal(r.gender, "bride");
  assert.equal(r.dob, "1995-06-15");
  assert.equal(r.maritalStatus, "divorced");
  assert.equal(r.heightCm, "163");
  assert.equal(r.complexion, "Fair");
  assert.equal(r.education, "BA (D.U)");
  assert.equal(r.occupation, "School Teacher");
  assert.equal(r.professionSector, "teachers");
  assert.equal(r.fatherOccupation, "Business Man (Late Shri Guljari Lal Bansal)");
  assert.equal(r.motherOccupation, "Housewife (Smt. Madhu Bansal)");
  assert.match(r.siblingsSummary, /Ashish Bansal.*Property Dealer/);
  assert.equal(r.citySlug, "faridabad");
  assert.equal(r.stateSlug, "haryana");
  assert.equal(r.nativeCity, "Ballabhgarh");
  assert.equal(r.mobile, "8562862823");
  assert.deepEqual(
    r.additionalMobiles.map((m) => m.mobile),
    ["8562862823", "7062444745"]
  );
  assert.equal(r.communitySlug, "agarwal");
});

test("Arpit Jain style: space-aligned table without colons, ordinal month DOB, 5.8 Feet, single-space composite Birth, multi-line education & profession, parenthetical mobile", () => {
  const sample = `
    PERSONAL INFORMATION
    Name    Arpit Jain
    Date of Birth   28th February 1993
    Time and Place of Birth 10:22 AM, Delhi
    Height    5.8 Feet
    Complexion   Very Fair
    Manglik    Non-Manglik

    Educational Qualification
    LL.M. (Intellectual Property Law), NLU Delhi
    LL.B., Faculty of Law, University of Delhi
    B.Com (H), Ramjas College

    Profession
    Advocate Practising at Delhi High Court

    FAMILY DETAILS
    Father Name   Mr. Mahesh Jain
    Father Occupation   Jewellery Business
    Mother Name   Mrs. Sunita Jain
    Mother Occupation   Homemaker
    Residential Address   Tri Nagar, Delhi - 110035
    Contact Number   Mr. Mahesh Jain (9811128028)
  `;
  const r = parseBiodataText(sample, { filenameHint: "Arpit Jain Tri Nagar.pdf" });
  assert.equal(r.firstName, "Arpit");
  assert.equal(r.lastName, "Jain");
  assert.equal(r.gender, "groom");
  assert.equal(r.dob, "1993-02-28");
  assert.equal(r.birthTime, "10:22");
  assert.equal(r.birthTimeUnknown, false);
  assert.equal(r.birthPlace, "Delhi");
  assert.equal(r.birthLat, 28.6139);
  assert.equal(r.heightCm, "173");
  assert.equal(r.manglikStatus, "non_manglik");
  assert.equal(r.educationTier, "masters");
  assert.match(r.education, /LL\.M\./);
  assert.match(r.education, /B\.Com/);
  assert.equal(r.professionSector, "lawyers");
  assert.match(r.occupation, /Advocate Practising/);
  assert.equal(r.citySlug, "north-delhi");
  assert.equal(r.stateSlug, "delhi");
  assert.equal(r.religion, "jain");
  assert.equal(r.communitySlug, "jain");
  assert.equal(r.mobile, "9811128028");
  assert.equal(r.additionalMobiles[0]?.label, "Mr. Mahesh Jain");
});

test("Ankush Gupta style: _ and - delimiters, Gorta/Cast typos, 14 -june-1998, 5'6 168 cm, Weight_80, father mobile", () => {
  const sample = `
    BIODATA
    Name - Ankush Gupta
    Date of birth- 14 -june-1998
    Height_5'6 168 cm
    Weight_80
    Gorta _Kashyap
    Cast - Agrahari
    Education_
    B.Tech (ECE)
    PG-DVLSI CDAC Mohali
    MCA
    Profession_ Senior VLSI Engineer at Intel
    Village address_
    Sector 50, Chandigarh
    Mobile father number _(9530661063)
  `;
  const r = parseBiodataText(sample, { filenameHint: "Ankush Gupta Chandigarh.docx" });
  assert.equal(r.firstName, "Ankush");
  assert.equal(r.lastName, "Gupta");
  assert.equal(r.gender, "groom");
  assert.equal(r.dob, "1998-06-14");
  assert.equal(r.heightCm, "168");
  assert.equal(r.weightKg, "80");
  assert.equal(r.ownGotra, "Kashyap");
  assert.equal(r.communitySlug, "baniya");
  assert.equal(r.subCaste, "Agrahari");
  assert.equal(r.educationTier, "masters");
  assert.match(r.education, /CDAC Mohali/);
  assert.equal(r.professionSector, "it-software");
  assert.equal(r.citySlug, "chandigarh");
  assert.equal(r.mobile, "9530661063");
});

test("Shubham Garg Jeevansathi style: header summary, Gothra typo, Bania-Agarwal, 25-35 LPA, +91 spaced mobile", () => {
  const sample = `
    Shubham Garg
    28 yrs, 5' 7", Hindu, Bania-Agarwal
    Time of Birth : 4:50 AM
    Place of Birth : Rohtak, Haryana
    Gothra : Garg
    Caste : Bania-Agarwal
    Income : 25-35 LPA
    Work : Senior Software Engineer
    Organization : Adobe Systems
    Diet : Vegetarian
    Page 2 Contact Details
    Mobile : +91 9896347797
  `;
  const r = parseBiodataText(sample, { referenceDate: new Date("2026-12-23T00:00:00Z") });
  assert.equal(r.firstName, "Shubham");
  assert.equal(r.lastName, "Garg");
  assert.equal(r.gender, "groom");
  assert.equal(r.dob, "1998-01-01");
  assert.equal(r.confidence.dobEstimated, true);
  assert.equal(r.heightCm, "170");
  assert.equal(r.birthTime, "04:50");
  assert.equal(r.birthPlace, "Rohtak, Haryana");
  assert.equal(r.ownGotra, "Garg");
  assert.equal(r.communitySlug, "agarwal");
  assert.equal(r.incomeBracketPersonal, "25-35 LPA");
  assert.equal(r.employerName, "Adobe Systems");
  assert.equal(r.diet, "pure_veg");
  assert.equal(r.mobile, "9896347797");
});

test("WhatsApp summary, pipe pairs, and Hindi Devanagari biodata", () => {
  const waText = `
    [12/11/26, 9:42 AM] Pt. Santosh Ji: *Name* : Dr. Ananya Mittal
    👉 DOB : May 14, 1996 | Height : 5 ft 5 in
    🔹 Caste : Agarwal | Gotra : Mittal | Maternal Gotra : Singhal
    ✅ Education : MD Medicine (AIIMS New Delhi)
    💼 Occupation : Senior Resident Doctor
    🔸 Food Preference : Jain
    📞 Contact : +91 9811223344
  `;
  const r1 = parseBiodataText(waText);
  assert.equal(r1.firstName, "Dr. Ananya");
  assert.equal(r1.lastName, "Mittal");
  assert.equal(r1.gender, "bride");
  assert.equal(r1.dob, "1996-05-14");
  assert.equal(r1.heightCm, "165");
  assert.equal(r1.ownGotra, "Mittal");
  assert.equal(r1.maternalGotra, "Singhal");
  assert.equal(r1.educationTier, "md_ms");
  assert.equal(r1.professionSector, "doctors");
  assert.equal(r1.diet, "jain");
  assert.equal(r1.mobile, "9811223344");

  const hindi = `
    व्यक्तिगत विवरण
    नाम : कुमारी प्रिया गर्ग
    जन्म तिथि : 10/11/1997
    जन्म समय : 07:35 AM
    जन्म स्थान : जयपुर
    ऊँचाई : 5'4"
    गोत्र : गर्ग
    मामा गोत्र : गोयल
    मांगलिक : आंशिक
    शिक्षा : MBA
    व्यवसाय : Product Manager
    खानपान : शाकाहारी
    मोबाइल : 9911002233
  `;
  const r2 = parseBiodataText(hindi);
  assert.equal(r2.firstName, "प्रिया");
  assert.equal(r2.lastName, "गर्ग");
  assert.equal(r2.gender, "bride");
  assert.equal(r2.dob, "1997-11-10");
  assert.equal(r2.birthTime, "07:35");
  assert.equal(r2.birthPlace, "जयपुर");
  assert.equal(r2.manglikStatus, "anshik_manglik");
  assert.equal(r2.diet, "pure_veg");
  assert.equal(r2.mobile, "9911002233");
});

test("JustShadi BiodataMaker WhatsApp summary and NRI USA formats", () => {
  const jsSummary = `
    ॥ श्री गणेशाय नमः ॥
    *Marriage Biodata · Kavita Singhal*
    • *Birth:* 1997-04-12 · 08:40 AM · New Delhi
    • *Height / Manglik:* 5'5" · Non-Manglik
    • *Community & Gotra:* Agarwal · Singhal / Bansal
    • *Rashi / Nakshatra:* Vrishabha / Rohini
    • *Education:* MBA (FMS Delhi)
    • *Profession:* Brand Manager · ₹22 LPA
    • *Father:* Shri Ashok Singhal (Business)
    • *Contact:* 9818001122
    • *Residence:* Edison, New Jersey, USA
  `;
  const r = parseBiodataText(jsSummary);
  assert.equal(r.firstName, "Kavita");
  assert.equal(r.lastName, "Singhal");
  assert.equal(r.gender, "bride");
  assert.equal(r.dob, "1997-04-12");
  assert.equal(r.birthTime, "08:40");
  assert.equal(r.birthPlace, "New Delhi");
  assert.equal(r.heightCm, "165");
  assert.equal(r.manglikStatus, "non_manglik");
  assert.equal(r.communitySlug, "agarwal");
  assert.equal(r.ownGotra, "Singhal");
  assert.equal(r.maternalGotra, "Bansal");
  assert.equal(r.rashi, "Vrishabha");
  assert.equal(r.nakshatra, "Rohini");
  assert.equal(r.countryCode, "US");
  assert.equal(r.nriResidencyStatus, "NRI (USA)");
  assert.equal(r.mobile, "9818001122");
});

test("Low-level unit helpers for DOB, Height, and BirthTime/City coords", () => {
  assert.equal(parseDobFlexible("28th Feb 1993"), "1993-02-28");
  assert.equal(parseDobFlexible("14 -june-1998"), "1998-06-14");
  assert.equal(parseDobFlexible("1995/08/09"), "1995-08-09");
  assert.equal(parseHeightToCm("5,4"), 163);
  assert.equal(parseHeightToCm("5.8 Feet"), 173);
  assert.equal(parseHeightToCm("5'6 168 cm"), 168);
  assert.equal(parseHeightToCm("1.75 m"), 175);
  const b = parseBirthTimeAndPlace("4:50 PM, Gurugram");
  assert.equal(b.birthTime, "16:50");
  assert.equal(b.birthPlace, "Gurugram");
  assert.ok(b.birthLat && b.birthLat > 28 && b.birthTz === 5.5);
});

  const base = "Name: Priya Sharma\nDate of Birth: 14/03/1997\n";
  const parse = (t: string) => parseBiodataText(base + t);

test("takes the candidate's number even when a parent's is listed first", () => {
    const p = parse("Father's Name: Rakesh Sharma\nFather's Mobile: 9811100022\nSiblings: 1 brother\nCandidate Mobile: 9876501234\n");
    assert.equal(p.mobile, "9876501234");
    assert.equal(p.confidence.mobileNeedsCheck, false);
    assert.doesNotMatch(p.siblingsSummary, /9876501234/);
});

test("prefers an unattributed contact number over a relative's", () => {
    const p = parse("Mother's Mobile: 9811100022\nContact No: 9876501234\n");
    assert.equal(p.mobile, "9876501234");
    assert.equal(p.confidence.mobileNeedsCheck, true);
});

test("flags a number that belongs only to a relative", () => {
    const p = parse("Father's Mobile: 9811100022\n");
    assert.equal(p.mobile, "9811100022");
    assert.ok(mapParsedBiodataToForms(p).checkKeys.includes("mobile"));
});

test("marks a community guessed from a surname for review", () => {
    assert.ok(mapParsedBiodataToForms(parse("Contact: 9876501234\n")).checkKeys.includes("communitySlug"));
    assert.ok(mapParsedBiodataToForms(parse("Caste: Brahmin\n")).autoFilledKeys.includes("communitySlug"));
});

test("keeps Education/Occupation within DB column caps and ignores programming Languages for Mother Tongue", () => {
    const resumeStyle = parse(
      [
        "Education: Chandigarh University B.E. Computer Science & Engineering, CGPA 7.8 Aug 2023 - 2027 (Expected); USPC Jain Public School Senior Secondary Non-Medical PCM Mar 2023; NPTEL IIT Kharagpur IoT Certification",
        "Occupation: Senior Principal Distributed Systems Engineer & Cloud Architect leading fintech microservices across AWS and Kubernetes clusters",
        "Languages: C, C++, Java, Python, JavaScript, TypeScript, SQL",
      ].join("\n")
    );
    assert.ok(resumeStyle.education.length <= 140, `Expected <=140, got ${resumeStyle.education.length}`);
    assert.ok(resumeStyle.occupation.length <= 120, `Expected <=120, got ${resumeStyle.occupation.length}`);
    assert.equal(resumeStyle.motherTongue, "hindi");
});

test("strips OCR icon prefixes ([2], (©), ®) and maps Haryana/Rajasthan regional cities accurately", () => {
    const achinLike = parseBiodataText(
      [
        "[2] Name : Achin Agarwal",
        "(©) Birth Time : 11:25 AM, Jhalawar (Raj.)",
        "® Complexion : Fair",
        "Mobile: 9214063274",
      ].join("\n")
    );
    assert.equal(achinLike.firstName, "Achin");
    assert.equal(achinLike.lastName, "Agarwal");
    assert.equal(achinLike.citySlug, "jhalawar");
    assert.equal(achinLike.stateSlug, "rajasthan");

    const abhishekLike = parseBiodataText("Name: Abhishek Jain\nAddress: Gohana, Haryana\nMobile: 9812202075\n");
    assert.equal(abhishekLike.citySlug, "gohana");
    assert.equal(abhishekLike.stateSlug, "haryana");
});

test("space-separated Name/Gotra, wrapped Father parens, belongs-to origin, LL.M. and Jain sect", () => {
  const sample = [
    "BIODATA",
    "Personal Information",
    "Name Ankit Jain",
    "Date of Birth 28th February 1993",
    "Time and Place of Birth 10:22 AM, Delhi",
    "Height 5.8 Feet",
    "Gotra Singhal",
    "Educational Qualification",
    "LL.M. from Delhi University, Delhi",
    "LL.B. from Delhi University, Delhi",
    "Profession",
    "Advocate, High Court, Delhi.",
    "Family Details",
    "Our family belongs to Narnaul (Haryana)",
    "Father Mr. Mahesh Jain (Book Publishing and Distribution",
    "Business)",
    "Mother Mrs. Anita Jain (Homemaker)",
    "Paternal Uncle Mr. Ashok Jain",
    "(Manager, Digambar Jain Mandir, Tri Nagar)",
    "Contact Number Mr. Mahesh Jain (9811100001)",
  ].join("\n");
  const p = parseBiodataText(sample);
  assert.equal(p.firstName, "Ankit");
  assert.equal(p.lastName, "Jain");
  assert.equal(p.gender, "groom");
  assert.equal(p.ownGotra, "Singhal");
  assert.equal(p.religion, "jain");
  assert.equal(p.subCaste, "Digambar");
  assert.equal(p.nativeCity, "Narnaul (Haryana)");
  assert.equal(p.educationTier, "masters");
  assert.equal(p.college, "Delhi University, Delhi");
  assert.equal(p.fatherOccupation, "Book Publishing and Distribution Business (Mr. Mahesh Jain)");
  assert.equal(p.unmappedLines.length, 0);
});

test("parenthetical DOB time+place, Complex alias, centered Word table labels and extended family guards", () => {
  const sample = [
    "BIO DATA",
    "Name\tMeera Gupta",
    "Date of Birth\tApril 18 th, 1998 (8:25am; Gangapur City, Rajasthan)",
    "Height\t5 ft 3 inches",
    "Gotra\tMangal (Agarwal)",
    "Complex\tFair",
    "Qualification\tChartered Accountant, B.Com.",
    "Working with Acme Capital Limited, Gurugram",
    "Occupation",
    "Since April 2022, presently as Executive",
    "Grand Father\tLate Sh. Mohan Gupta",
    "Er. Ramesh Gupta, Assistant Engineer, Jaipur",
    "Father\tExecutive Member, Samaj Samiti",
    "Mother\tSmt. Sunita Gupta (Homemaker)",
    "Sibling\tDr. Aman Gupta (MBBS)",
    "1. Sh. Rajesh Gupta",
    "Uncle",
    "56, Sundar Nagar, Mansarovar, Jaipur 302020",
    "Address",
    "+91 98111 00002",
    "Contact us\t+91 98111 00003",
    "sample@example.com",
  ].join("\n");
  const p = parseBiodataText(sample);
  assert.equal(p.dob, "1998-04-18");
  assert.equal(p.birthTime, "08:25");
  assert.equal(p.birthPlace, "Gangapur City, Rajasthan");
  assert.equal(p.complexion, "Fair");
  assert.equal(p.employerName, "Acme Capital Limited, Gurugram");
  assert.equal(p.occupation, "Since April 2022, presently as Executive");
  assert.equal(p.fatherOccupation, "Assistant Engineer, Jaipur (Er. Ramesh Gupta)");
  assert.equal(p.siblingsSummary, "Dr. Aman Gupta (MBBS)");
  assert.equal(p.bioShort.includes("98111"), false);
  assert.equal(p.email, "sample@example.com");
});

test("Education & Profession / Hobbies & Interests headings, Brother-in-law, Residence Own House and garbled ₹ glyph", () => {
  const sample = [
    "BIODATA",
    "Name: Rohan Goyal",
    "Date of Birth: 29 September 1991",
    "Height: 5'8\"",
    "Residence: Own House (Independent Floor)",
    "Education & Profession",
    "Education: Graduate from Delhi University",
    "Occupation: General Manager in a Private Firm (Noida)",
    "Annual Income: n20–25 Lakhs",
    "Hobbies & Interests",
    "Traveling, Fitness, and Music; enjoys an active lifestyle",
    "Family Details",
    "Brother: Mayank Goyal (MNC)",
    "Brother-in-law: Keshav Aggarwal (Builder)",
    "Mobile: +91 98111 00004",
  ].join("\n");
  const p = parseBiodataText(sample);
  assert.equal(p.ownHouse, true);
  assert.equal(p.education, "Graduate from Delhi University");
  assert.equal(p.college, "Delhi University");
  assert.equal(p.professionSector, "mba");
  assert.equal(p.incomeBracketPersonal, "₹20–25 Lakhs");
  assert.deepEqual(p.hobbies, ["Traveling", "Fitness", "Music"]);
  assert.doesNotMatch(p.siblingsSummary, /in-law/i);
});

test("dotted ft./in. height, M.A masters tier, Vaishy baniya mapping and Gan ignore", () => {
  assert.equal(parseHeightToCm("5 ft. 5 in."), 165);
  const p = parseBiodataText(
    [
      "|| SHREE GANESHAYA NAMAH ||",
      "Name : Kabir Agarwal",
      "Date of Birth : 18/02/1993",
      "Caste : Vaishy",
      "Gotra : Goyal",
      "Gan : Manushya",
      "Height : 5 ft. 5 in.",
      "Education : B.Com LL.B. M.A (Sociology,Hindi)",
      "Occupation : Advocate",
      "Contact No. : 07599000005",
    ].join("\n")
  );
  assert.equal(p.heightCm, "165");
  assert.equal(p.communitySlug, "baniya");
  assert.equal(p.educationTier, "masters");
  assert.equal(p.mobile, "7599000005");
  assert.equal(p.unmappedLines.length, 0);
});

test("parseDobFlexible handles OCR-garbled superscript ordinals cleanly", () => {
  assert.equal(parseDobFlexible('April 18", 1998 (8:25am; Gangapur City, Rajasthan)'), "1998-04-18");
  assert.equal(parseDobFlexible("April 18°, 1998"), "1998-04-18");
  assert.equal(parseDobFlexible("April 18ᵗʰ, 1998"), "1998-04-18");
  assert.equal(parseDobFlexible("18™ April 1998"), "1998-04-18");
});
