import assert from "node:assert/strict";
import test from "node:test";
import { isLegacyPdfBrowser } from "./browser-pdf-compat.ts";
import { hasPdfMagicHeader, renderPdfPageToJpeg } from "./server-pdf-preview.ts";

test("isLegacyPdfBrowser flags Windows 7/8 and older Chrome, Edge, Firefox, Safari", () => {
  // Windows 7 Chrome 109 (last Chrome for Win 7)
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Windows NT 6.1; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Safari/537.36"),
    true
  );
  // Windows 10 older Chrome 112
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36"),
    true
  );
  // Windows 8.1 even with newer Chrome tag
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Windows NT 6.3; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.0.0 Safari/537.36"),
    true
  );
  // Older Edge 118
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36 Edg/118.0.2088.76"),
    true
  );
  // Older Firefox 115 ESR (Win 7)
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Windows NT 6.1; Win64; x64; rv:115.0) Gecko/20100101 Firefox/115.0"),
    true
  );
  // Older Safari 16.6
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15"),
    true
  );
});

test("isLegacyPdfBrowser keeps modern browsers on instant PDF.js canvas", () => {
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"),
    false
  );
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36 Edg/132.0.0.0"),
    false
  );
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"),
    false
  );
  assert.equal(
    isLegacyPdfBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15"),
    false
  );
});

test("hasPdfMagicHeader validates PDF headers and rejects non-PDF uploads", () => {
  assert.equal(hasPdfMagicHeader(new TextEncoder().encode("%PDF-1.4\n...")), true);
  assert.equal(hasPdfMagicHeader(new TextEncoder().encode("   %PDF-1.7\n...")), true);
  assert.equal(hasPdfMagicHeader(new TextEncoder().encode("<html><script>alert(1)</script></html>")), false);
  assert.equal(hasPdfMagicHeader(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])), false);
  assert.equal(hasPdfMagicHeader(new Uint8Array([])), false);
});

test("renderPdfPageToJpeg accepts a Node Buffer and returns a valid JPEG", async () => {
  // Minimal valid 1-page PDF generated via pdf-lib so test never depends on external files.
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([400, 560]);
  page.drawText("JustShadi PDF Compatibility Test", { x: 40, y: 500, size: 16, font });
  const nodeBuf = Buffer.from(await doc.save());
  assert.equal(Buffer.isBuffer(nodeBuf), true);

  const rendered = await renderPdfPageToJpeg(nodeBuf, { page: 1, width: 600 });
  assert.equal(rendered.pageCount, 1);
  assert.equal(rendered.page, 1);
  assert.equal(rendered.width, 600);
  // JPEG SOI magic bytes (FF D8 FF)
  assert.equal(rendered.jpeg[0], 0xff);
  assert.equal(rendered.jpeg[1], 0xd8);
  assert.equal(rendered.jpeg[2], 0xff);
  assert.ok(rendered.jpeg.byteLength > 2000);
});
