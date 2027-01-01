import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as CFB from "cfb";
import { strToU8, zipSync } from "fflate";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { parseBiodataText } from "./biodata-parser.ts";
import { extractFromDocx, extractFromLegacyDoc, extractFromOdt } from "./biodata-extract/office.ts";
import { reconstructPdfTextItems, shouldRunPdfOcr, type PdfTextLikeItem } from "./biodata-extract/pdf.ts";
import { enhanceOcrImageData } from "./biodata-extract/ocr.ts";
import {
  detectMagicFormat,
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

  const present = [manishaPath, arpitPath, ankushPath, shubhamPath, scanPath].filter((p) => fs.existsSync(p));
  if (present.length === 0) {
    t.skip("Local candidate download corpus not present in CI");
    return;
  }

  // 1. Manisha Bansal Ballabhgarh.pdf
  if (fs.existsSync(manishaPath)) {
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
  }

  // 2. Arpit Jain Tri Nagar.pdf
  if (fs.existsSync(arpitPath)) {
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
  }

  // 3. Ankush Gupta Chandigarh.docx
  if (fs.existsSync(ankushPath)) {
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
  }

  // 4. Shubham Garg New Delhi.pdf
  if (fs.existsSync(shubhamPath)) {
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
  }

  // 5. WhatsApp scanned PDF has <50 alphanumeric chars -> triggers browser OCR fallback cleanly
  if (fs.existsSync(scanPath)) {
    const scPdf = await extractPdfTextInNode(scanPath);
    assert.equal(shouldRunPdfOcr(scPdf.text, true), true, "Scanned PDF should trigger OCR fallback");
  }
});

test("shouldRunPdfOcr catches CamScanner/Canva watermark text layers while skipping real digital biodatas", () => {
  assert.equal(shouldRunPdfOcr("Scanned with CamScanner Page 1 of 2 Created with Canva Powered by TapScanner", true), true);
  assert.equal(shouldRunPdfOcr("Name: Priya Jain\nDate of Birth: 14-05-1996\nGotra: Jain\nMobile: 9811223344", true), false);
});

test("enhanceOcrImageData stretches pastel low-contrast scans, auto-inverts dark cards, and binarizes cleanly", () => {
  // Low-contrast pastel card (pixels 180..220) -> stretches near 0..255
  const pastel = new Uint8ClampedArray([180, 180, 180, 255, 200, 200, 200, 255, 220, 220, 220, 255, 220, 220, 220, 255]);
  const stretched = enhanceOcrImageData(pastel, 2, 2);
  assert.ok(stretched[0]! < stretched[8]!, "Dark ink should stay darker than background");
  assert.ok(stretched[8]! - stretched[0]! > 150, `Expected strong contrast stretch, got ${stretched[8]! - stretched[0]!}`);

  // Dark card with white text -> auto-inverted so text becomes dark on white
  const darkCard = new Uint8ClampedArray([
    15, 15, 15, 255, 15, 15, 15, 255,
    15, 15, 15, 255, 230, 230, 230, 255,
  ]);
  const inverted = enhanceOcrImageData(darkCard, 2, 2, { binarize: true });
  assert.equal(inverted[0], 255, "Dark background should invert to white (255)");
  assert.equal(inverted[12], 0, "Bright text should invert to black (0)");

  // Thick dark maroon wedding border around cream interior must NOT trigger false invert
  const w = 32;
  const h = 32;
  const framed = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const isBorder = x < 5 || x >= w - 5 || y < 5 || y >= h - 5;
      const isInk = x === 16 && y >= 10 && y <= 22;
      framed[p] = isBorder ? 60 : isInk ? 30 : 245;
      framed[p + 1] = isBorder ? 12 : isInk ? 20 : 238;
      framed[p + 2] = isBorder ? 25 : isInk ? 20 : 225;
      framed[p + 3] = 255;
    }
  }
  const adaptiveOut = enhanceOcrImageData(framed, w, h, { adaptive: true, sharpen: true });
  const creamPixel = adaptiveOut[(12 * w + 12) * 4];
  assert.equal(creamPixel, 255, "Cream interior inside dark wedding border must remain white (255)");
});

test("detectMagicFormat identifies misnamed PDF, DOCX/ZIP, OLE2 DOC, RTF, and image headers", () => {
  assert.equal(detectMagicFormat(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])), "pdf");
  assert.equal(detectMagicFormat(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00])), "zip");
  assert.equal(detectMagicFormat(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])), "ole2");
  assert.equal(detectMagicFormat(new Uint8Array([0x7b, 0x5c, 0x72, 0x74, 0x66, 0x31, 0x5c, 0x61])), "rtf");
  assert.equal(detectMagicFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image");
});

test("WordprocessingML extractor strips w:instrText hyperlinks and preserves w:noBreakHyphen", () => {
  const xml = `<w:document><w:body><w:p><w:r><w:instrText>HYPERLINK mailto:x@y.com</w:instrText><w:t>DOB: 14</w:t><w:noBreakHyphen/><w:t>05</w:t><w:noBreakHyphen/><w:t>1996</w:t></w:r></w:p></w:body></w:document>`;
  const text = extractTextFromDocXml(xml);
  assert.doesNotMatch(text, /HYPERLINK/);
  assert.match(text, /DOB:\s*14-05-1996/);
});
