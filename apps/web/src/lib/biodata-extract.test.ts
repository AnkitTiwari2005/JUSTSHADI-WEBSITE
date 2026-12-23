import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as CFB from "cfb";
import { strToU8, zipSync } from "fflate";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { parseBiodataText } from "./biodata-parser.ts";
import { extractFromDocx, extractFromLegacyDoc, extractFromOdt } from "./biodata-extract/office.ts";
import { reconstructPdfTextItems, type PdfTextLikeItem } from "./biodata-extract/pdf.ts";
import {
  extractTextFromDocXml,
  extractTextFromHtml,
  extractTextFromRtf,
} from "./biodata-extract/text-formats.ts";

async function extractPdfTextInNode(filePath: string): Promise<{ text: string; numPages: number }> {
  const bytes = new Uint8Array(fs.readFileSync(filePath));
  const doc = await pdfjs.getDocument({ data: bytes, verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const reconstructed = reconstructPdfTextItems(tc.items as PdfTextLikeItem[]);
    if (reconstructed) pages.push(reconstructed);
  }
  return { text: pages.join("\n"), numPages: doc.numPages };
}

test("RTF extractor skips font/stylesheet groups and decodes tables, tabs, and Unicode", () => {
  const rtf = String.raw`{\rtf1\ansi{\fonttbl{\f0 Arial;}}{\colortbl;\red0\green0\blue0;}\par Name:\tab Siddharth Garg\par Date of Birth:\tab 12-08-1995\par Caste:\tab Agarwal\par City:\tab New Delhi\par Salary\u8212?\tab 24 LPA\par}`;
  const text = extractTextFromRtf(rtf);
  assert.doesNotMatch(text, /Arial/);
  const parsed = parseBiodataText(text);
  assert.equal(parsed.firstName, "Siddharth");
  assert.equal(parsed.lastName, "Garg");
  assert.equal(parsed.dob, "1995-08-12");
  assert.equal(parsed.communitySlug, "agarwal");
  assert.equal(parsed.citySlug, "new-delhi");
});

test("WordprocessingML XML extractor handles tables, textboxes, and deduplicates mc:Fallback", () => {
  const xml = `
    <w:document>
      <w:body>
        <w:tbl>
          <w:tr><w:tc><w:p><w:r><w:t>Name</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Rohan Aggarwal</w:t></w:r></w:p></w:tc></w:tr>
          <w:tr><w:tc><w:p><w:r><w:t>Date of Birth</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>05-03-1995</w:t></w:r></w:p></w:tc></w:tr>
        </w:tbl>
        <mc:AlternateContent>
          <mc:Choice><w:txbxContent><w:p><w:r><w:t>Mobile: 9811223344</w:t></w:r></w:p></w:txbxContent></mc:Choice>
          <mc:Fallback><w:txbxContent><w:p><w:r><w:t>Mobile: 9811223344</w:t></w:r></w:p></w:txbxContent></mc:Fallback>
        </mc:AlternateContent>
      </w:body>
    </w:document>
  `;
  const text = extractTextFromDocXml(xml);
  assert.equal(text.match(/9811223344/g)?.length, 1, "mc:Fallback duplicate should be stripped");
  const parsed = parseBiodataText(text);
  assert.equal(parsed.firstName, "Rohan");
  assert.equal(parsed.lastName, "Aggarwal");
  assert.equal(parsed.dob, "1995-03-05");
  assert.equal(parsed.mobile, "9811223344");
});

test("ODT extractor reads synthetic OpenDocument zip and parses biodata", async () => {
  const contentXml = `
    <office:document-content>
      <office:body><office:text>
        <text:p>Name: Meera Bansal</text:p>
        <text:p>Date of Birth: 19/09/1997</text:p>
        <text:p>Gotra: Bansal</text:p>
        <text:p>Mobile: 9899112233</text:p>
      </office:text></office:body>
    </office:document-content>
  `;
  const odtBytes = zipSync({ "content.xml": strToU8(contentXml) });
  const res = await extractFromOdt(odtBytes);
  const parsed = parseBiodataText(res.text);
  assert.equal(parsed.firstName, "Meera");
  assert.equal(parsed.lastName, "Bansal");
  assert.equal(parsed.dob, "1997-09-19");
  assert.equal(parsed.ownGotra, "Bansal");
  assert.equal(parsed.mobile, "9899112233");
});

test("DOCX extractor rejects archive with >300 entries (ZIP bomb guard)", async () => {
  const entries: Record<string, Uint8Array> = { "word/document.xml": strToU8("<w:document/>") };
  for (let i = 0; i < 305; i++) {
    entries[`word/media/f${i}.png`] = new Uint8Array([1, 2, 3]);
  }
  const bombBytes = zipSync(entries);
  await assert.rejects(() => extractFromDocx(bombBytes), /ZIP bomb/i);
});

test("HTML extractor parses biodata table and ignores script tags", () => {
  const html = `
    <html><body>
      <script>const evil = "Name: Hacker";</script>
      <table>
        <tr><th>Name</th><td>Priya Jain</td></tr>
        <tr><th>DOB</th><td>11-11-1996</td></tr>
        <tr><th>Mobile</th><td>9871112233</td></tr>
      </table>
    </body></html>
  `;
  const text = extractTextFromHtml(html);
  assert.doesNotMatch(text, /Hacker/);
  const parsed = parseBiodataText(text);
  assert.equal(parsed.firstName, "Priya");
  assert.equal(parsed.lastName, "Jain");
  assert.equal(parsed.dob, "1996-11-11");
  assert.equal(parsed.mobile, "9871112233");
});

test("Legacy .doc CFB parser extracts readable text runs and blocks encrypted .doc", () => {
  const cfbPlain = CFB.utils.cfb_new();
  const payload = Buffer.from(
    "\x00".repeat(32) +
      "Name: Aarav Goyal\rDate of Birth: 14-05-1996\rGotra: Goyal\rMobile: 9811223344\r",
    "latin1"
  );
  CFB.utils.cfb_add(cfbPlain, "/WordDocument", Array.from(payload));
  const plainBytes = new Uint8Array(CFB.write(cfbPlain, { type: "array" }) as number[]);
  const res = extractFromLegacyDoc(plainBytes);
  const parsed = parseBiodataText(res.text);
  assert.equal(parsed.firstName, "Aarav");
  assert.equal(parsed.lastName, "Goyal");
  assert.equal(parsed.mobile, "9811223344");

  const cfbEnc = CFB.utils.cfb_new();
  const encBuf = new Uint8Array(32);
  encBuf[0x0b] = 0x01; // Word FIB fEncrypted flag
  CFB.utils.cfb_add(cfbEnc, "/WordDocument", Array.from(encBuf));
  const encBytes = new Uint8Array(CFB.write(cfbEnc, { type: "array" }) as number[]);
  assert.throws(() => extractFromLegacyDoc(encBytes), /encrypted/i);
});

test("Real candidate files (when present locally on disk) extract accurately end-to-end", async (t) => {
  const manishaPath = "C:/Users/ankit/Downloads/Manisha Bansal Ballabhgarh.pdf";
  const arpitPath = "C:/Users/ankit/Downloads/Arpit Jain Tri Nagar.pdf";
  const ankushPath = "C:/Users/ankit/Downloads/Ankush Gupta Chandigarh.docx";
  const shubhamPath = "C:/Users/ankit/Downloads/Shubham Garg New Delhi.pdf";
  const scanPath = "C:/Users/ankit/Downloads/WhatsApp Image 2026-11-03 at 13.44.01.pdf";

  if (!fs.existsSync(manishaPath)) {
    t.skip("Local candidate download corpus not present in CI");
    return;
  }

  // 1. Manisha Bansal Ballabhgarh.pdf
  const mPdf = await extractPdfTextInNode(manishaPath);
  const m = parseBiodataText(mPdf.text, { filenameHint: "Manisha Bansal Ballabhgarh.pdf" });
  assert.equal(m.firstName, "Manisha");
  assert.equal(m.lastName, "Bansal");
  assert.equal(m.gender, "bride");
  assert.equal(m.dob, "1997-08-18");
  assert.equal(m.maritalStatus, "divorced");
  assert.equal(m.heightCm, "163");
  assert.equal(m.citySlug, "faridabad");
  assert.match(m.nativeCity, /Bharatpur/i);
  assert.ok(m.additionalMobiles.length >= 2, `Expected >=2 phones, got ${m.additionalMobiles.length}`);
  assert.doesNotMatch(m.occupation, /housewife/i);

  // 2. Arpit Jain Tri Nagar.pdf
  const aPdf = await extractPdfTextInNode(arpitPath);
  const a = parseBiodataText(aPdf.text, { filenameHint: "Arpit Jain Tri Nagar.pdf" });
  assert.equal(a.firstName, "Arpit");
  assert.equal(a.lastName, "Jain");
  assert.equal(a.gender, "groom");
  assert.equal(a.dob, "1993-02-28");
  assert.equal(a.heightCm, "173");
  assert.equal(a.birthTime, "10:22");
  assert.equal(a.citySlug, "north-delhi");
  assert.equal(a.stateSlug, "delhi");
  assert.equal(a.mobile, "9811128028");
  assert.match(a.occupation, /advocate/i);
  assert.equal(a.professionSector, "lawyers");

  // 3. Ankush Gupta Chandigarh.docx
  const akDoc = await extractFromDocx(new Uint8Array(fs.readFileSync(ankushPath)));
  const ak = parseBiodataText(akDoc.text, { filenameHint: "Ankush Gupta Chandigarh.docx" });
  assert.equal(ak.firstName, "Ankush");
  assert.equal(ak.lastName, "Gupta");
  assert.equal(ak.gender, "groom");
  assert.equal(ak.dob, "1998-06-14");
  assert.equal(ak.ownGotra, "Kashyap");
  assert.equal(ak.communitySlug, "baniya");
  assert.equal(ak.heightCm, "168");
  assert.equal(ak.weightKg, "80");
  assert.equal(ak.mobile, "9530661063");

  // 4. Shubham Garg New Delhi.pdf
  const shPdf = await extractPdfTextInNode(shubhamPath);
  const sh = parseBiodataText(shPdf.text, { filenameHint: "Shubham Garg New Delhi.pdf" });
  assert.equal(sh.firstName, "Shubham");
  assert.equal(sh.lastName, "Garg");
  assert.equal(sh.gender, "groom");
  assert.equal(sh.dob, "1994-10-20");
  assert.equal(sh.ownGotra, "Garg");
  assert.equal(sh.employerName, "BALAJI TRADING");
  assert.equal(sh.educationTier, "masters");
  assert.match(sh.fatherOccupation, /Businessperson/i);
  assert.match(sh.motherOccupation, /Homemaker/i);
  assert.equal(sh.rashi, "Mesh");
  assert.equal(sh.mobile, "9896347797");

  // 5. WhatsApp scanned PDF has <50 alphanumeric chars -> triggers browser OCR fallback cleanly
  const scPdf = await extractPdfTextInNode(scanPath);
  const scAlnum = (scPdf.text.match(/[A-Za-z0-9]/g) ?? []).length;
  assert.ok(scAlnum < 50, `Expected <50 text chars on scanned PDF so OCR triggers, got ${scAlnum}`);
});
