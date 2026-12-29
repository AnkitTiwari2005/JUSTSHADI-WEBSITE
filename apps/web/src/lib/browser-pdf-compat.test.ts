import assert from "node:assert/strict";
import test from "node:test";
import { isLegacyPdfBrowser } from "./browser-pdf-compat.ts";
import { fetchServerPdfPreview, getCachedServerPdfPreview } from "./client-pdf-preview-cache.ts";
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

  // Confirm high-res OCR width (<=2000px) renders cleanly too
  const hi = await renderPdfPageToJpeg(nodeBuf, { page: 1, width: 1500 });
  assert.equal(hi.width, 1500);
  assert.equal(hi.jpeg[0], 0xff);
});

test("fetchServerPdfPreview deduplicates concurrent requests and reuses cached entries", async () => {
  const origFetch = globalThis.fetch;
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let calls = 0;
  URL.createObjectURL = () => `blob:mock-${++calls}`;
  URL.revokeObjectURL = () => {};
  globalThis.fetch = (async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 25));
    return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), {
      status: 200,
      headers: { "Content-Type": "image/jpeg", "X-PDF-Page-Count": "2" },
    });
  }) as typeof fetch;

  try {
    const sample = new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF");
    const [a, b] = await Promise.all([
      fetchServerPdfPreview({ bytes: sample, page: 1, width: 1500 }),
      fetchServerPdfPreview({ bytes: sample, page: 1, width: 1500 }),
    ]);
    assert.equal(calls, 2); // 1 fetch + 1 createObjectURL
    assert.equal(a.objectUrl, b.objectUrl);
    assert.equal(a.pageCount, 2);
    const cached = getCachedServerPdfPreview(sample, 1, 1500);
    assert.equal(cached?.objectUrl, a.objectUrl);

    // Caller aborting its own wait does not corrupt cached fetch
    const ctrl = new AbortController();
    const other = new TextEncoder().encode("%PDF-1.7\n2 0 obj\n<<>>\nendobj\ntrailer\n%%EOF");
    const p1 = fetchServerPdfPreview({ bytes: other, page: 1, width: 1500, signal: ctrl.signal });
    const p2 = fetchServerPdfPreview({ bytes: other, page: 1, width: 1500 });
    ctrl.abort();
    await assert.rejects(() => p1, { name: "AbortError" });
    const ok = await p2;
    assert.equal(ok.pageCount, 2);
  } finally {
    globalThis.fetch = origFetch;
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  }
});
