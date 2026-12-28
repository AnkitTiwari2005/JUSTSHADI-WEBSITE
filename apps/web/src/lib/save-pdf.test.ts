import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pdfTitle, printDialogBlocked } from "./save-pdf.ts";

const CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36 Edg/141.0";

test("ordinary browsers use the print window; in-app browsers get a file instead", () => {
  for (const ua of [CHROME, SAFARI, DESKTOP]) assert.equal(printDialogBlocked(ua), false, ua);
  const blocked = [
    CHROME.replace("Pixel 7)", "Pixel 7; wv)"),
    `${CHROME} Instagram 350.0`,
    `${SAFARI} [FBAN/FBIOS;FBAV/480.0]`,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  ];
  for (const ua of blocked) assert.equal(printDialogBlocked(ua), true, ua);
});

test("the suggested file name keeps Hindi names and drops path characters", () => {
  assert.equal(pdfTitle("JustShadi-Kundli-आरव शर्मा.pdf"), "JustShadi-Kundli-आरव-शर्मा");
  assert.equal(pdfTitle('..\\..//a:b*c?"d<e>f|g.PDF'), "a-b-c-d-e-f-g");
  assert.equal(pdfTitle("///.pdf"), "JustShadi-Report");
  assert.equal(Array.from(pdfTitle("क".repeat(200))).length, 96);
});

test("every Download PDF button generates a file directly without opening the print dialog", () => {
  const screens = ["FreeKundliClient", "KundliMatchingClient", "ManglikDoshaClient", "BiodataMakerClient", "WeddingBudgetClient", "FamilyMatchCompareModal"];
  for (const name of screens) {
    const source = readFileSync(new URL(`../components/${name}.tsx`, import.meta.url), "utf8");
    assert.ok(!source.includes("openSaveAsPdf("), `${name} must not open the print dialog on Download PDF`);
    assert.match(source, /await download(Patrika|Element)Pdf\(/, `${name} must call direct PDF download`);
  }
});
