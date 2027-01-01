import assert from "node:assert/strict";
import { test } from "node:test";
import { detectSkew, findPageQuad, prepareDocument, removeRules, rotate, type Gray } from "./biodata-extract/image-prep.ts";
import { textFromWords, type Word } from "./biodata-extract/layout.ts";
import { normalizeOcrText } from "./biodata-extract/ocr-normalize.ts";
import { scoreOcrRead } from "./biodata-extract/ocr.ts";
import { parseBiodataText } from "./biodata-parser.ts";
import { mapParsedBiodataToForms } from "./biodata-tab-mapper.ts";

function blank(width: number, height: number, level = 255): Gray {
  return { data: new Uint8Array(width * height).fill(level), width, height };
}

function fill(img: Gray, x0: number, y0: number, w: number, h: number, level: number) {
  for (let y = y0; y < y0 + h; y++) img.data.fill(level, y * img.width + x0, y * img.width + x0 + w);
}

/** A page of "text": rows of short dark blocks, like words. */
function textPage(width = 600, height = 800): Gray {
  const page = blank(width, height);
  for (let y = 60; y < height - 60; y += 34) {
    for (let x = 50, i = 0; x < width - 110; x += 62 + (i % 3) * 9, i++) fill(page, x, y, 40 + (i % 3) * 8, 11, 20);
  }
  return page;
}

test("skew is measured and removed", () => {
  for (const angle of [-7, -3, 4, 9]) {
    const found = detectSkew(rotate(textPage(), angle));
    assert.equal(found.sideways, false);
    assert.ok(Math.abs(found.degrees - angle) <= 0.6, `${angle}° read as ${found.degrees}°`);
  }
});

test("a page lying on its side is turned upright", () => {
  const turned = rotate(textPage(), 90);
  const out = prepareDocument(turned);
  assert.equal(out.sideways, true);
  assert.ok(out.page.height > out.page.width);
});

test("a sheet on a dark table is cut out; a full-page scan is left alone", () => {
  const photo = blank(900, 1100, 60);
  fill(photo, 150, 150, 600, 800, 235);
  const quad = findPageQuad(photo);
  assert.ok(quad);
  assert.ok(Math.abs(quad[0][0] - 150) < 12 && Math.abs(quad[2][1] - 950) < 12);
  assert.equal(findPageQuad(textPage()), null);
});

test("form lines are erased and the writing stays", () => {
  const page = textPage();
  fill(page, 20, 45, 560, 2, 0);
  fill(page, 20, 760, 560, 30, 0);
  const cleaned = removeRules(page);
  assert.equal(cleaned.data[45 * page.width + 300], 255);
  assert.ok(cleaned.data[(60 + 5) * page.width + 60]! < 100);
  assert.equal(cleaned.data[775 * page.width + 300], 0, "a filled band is not a line");
});

const word = (text: string, x0: number, y0: number): Word => ({ text, x0, y0, x1: x0 + text.length * 10, y1: y0 + 16, confidence: 90 });

test("two columns of labelled text are read one after the other", () => {
  const left = ["Name:", "Height:", "Gotra:", "Caste:", "Religion:", "Diet:"];
  const right = ["Education:", "Occupation:", "Income:", "Father:", "Mother:", "Address:"];
  const words = left.flatMap((label, i) => [word(label, 10, i * 30), word("one", 120, i * 30), word(right[i]!, 400, i * 30), word("two", 520, i * 30)]);
  const lines = textFromWords(words).split("\n");
  assert.equal(lines.length, 12);
  assert.match(lines[0]!, /^Name:/);
  assert.match(lines[6]!, /^Education:/);
});

const HINDI = `वैवाहिक परिचय
नाम : अमित वर्मा
जन्म तिथि : ०३-०९-१९९४
जन्म समय : शाम ५:४०
जन्म स्थान : कानपुर
लम्बाई : 5 फीट 9 इंच
जाति : कायस्थ
गोत्र : कश्यप
ननिहाल गोत्र : गर्ग
मांगलिक : हाँ
पिता का नाम : श्री सुरेश वर्मा
पिता का व्यवसाय : व्यापार
मोबाइल नंबर : ९८३९०११२२३`;

test("a Hindi biodata fills the same fields as an English one", () => {
  const p = parseBiodataText(HINDI);
  assert.equal(p.firstName, "अमित");
  assert.equal(p.lastName, "वर्मा");
  assert.equal(p.gender, "groom");
  assert.equal(p.dob, "1994-09-03");
  assert.equal(p.birthTime, "17:40");
  assert.equal(p.birthPlace, "कानपुर");
  assert.ok(p.birthLat);
  assert.equal(p.heightCm, "175");
  assert.equal(p.communitySlug, "kayastha");
  assert.equal(p.maternalGotra, "गर्ग");
  assert.equal(p.manglikStatus, "manglik");
  assert.match(p.fatherOccupation, /व्यापार/);
  assert.equal(p.mobile, "9839011223");
});

test("community and city are never made up", () => {
  const p = parseBiodataText("Name: Asha Rao\nDOB: 12/04/1996\nMobile: 9876501234");
  assert.equal(p.communitySlug, "");
  assert.equal(p.citySlug, "");
  const mapped = mapParsedBiodataToForms(p);
  assert.equal(mapped.coreForm.communitySlug, "");
  for (const key of ["communitySlug", "citySlug", "religion", "diet"]) assert.ok(mapped.checkKeys.includes(key), key);
});

test("a written caste is matched as a whole word and never overridden by the surname", () => {
  assert.equal(parseBiodataText("Name: Ravi Sharma\nCaste: Jatav").communitySlug, "");
  assert.equal(parseBiodataText("Name: Ravi Kumar\nCaste: Sikhwal Brahmin").communitySlug, "brahmin");
});

test("a dotted date is not a birth time, and an income is not a height", () => {
  const p = parseBiodataText("Name: Asha Rao\nDate & Time of Birth: 12.03.1996, 10:30 PM\nIncome: 6.5 LPA");
  assert.equal(p.dob, "1996-03-12");
  assert.equal(p.birthTime, "22:30");
  assert.equal(p.heightCm, "");
});

test("a camera file name is not taken for a person's name", () => {
  const p = parseBiodataText("Height: 5'4\"", { filenameHint: "IMG-20250101-WA0003.jpg" });
  assert.equal(p.firstName, "");
});

test("a parent's number written in Hindi is flagged", () => {
  const p = parseBiodataText("नाम : नेहा त्रिपाठी\nपिता का मोबाइल : 9415023456");
  assert.equal(p.confidence.mobileNeedsCheck || p.confidence.warnings.some((w) => /family member/.test(w)), true);
});

test("common OCR slips are repaired", () => {
  assert.equal(normalizeOcrText("Full Name: Meenakshi lyer"), "Full Name: Meenakshi Iyer");
  assert.equal(normalizeOcrText("Height: 5ft Sin"), "Height: 5ft 5in");
  assert.equal(normalizeOcrText("Income: 12 lpa"), "Income: 12 lpa");
});

test("Singh and Kaur settle the gender of a shared first name", () => {
  assert.equal(parseBiodataText("Name: Harpreet Singh\nReligion: Sikh").gender, "groom");
  const jatSikh = parseBiodataText("Name: Harpreet Singh\nCaste: Jat Sikh");
  assert.equal(jatSikh.gender, "groom");
  assert.equal(jatSikh.religion, "sikh");
  assert.equal(parseBiodataText("Name: Harpreet Kaur").gender, "bride");
});

test("a Hindi page counts its labels, so a good first reading is accepted", () => {
  assert.ok(scoreOcrRead("नाम : अमित\nजन्म तिथि\nगोत्र\nपिता", 90) > scoreOcrRead("अमित\nवर्मा\nकानपुर\nलखनऊ", 90));
});

test("stray marks around Hindi words are dropped", () => {
  assert.equal(normalizeOcrText("गोत्र : शांडिल\u094D\u094Dय"), "गोत्र : शांडिल\u094Dय");
  assert.equal(parseBiodataText("जन्म स्थान : WIE वाराणसी").birthPlace, "वाराणसी");
  assert.equal(parseBiodataText("Birth Place : New Delhi").birthPlace, "New Delhi");
});
