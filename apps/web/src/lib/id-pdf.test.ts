import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateSync } from "node:zlib";
import { PDFDocument, PDFName, PDFString, StandardFonts } from "pdf-lib";
import { sanitizeIdPdf } from "./id-pdf.ts";

async function card(extra?: (doc: PDFDocument) => Promise<void> | void, useObjectStreams = true) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([320, 200]);
  page.drawText("Sample ID card", { x: 20, y: 150, font: await doc.embedFont(StandardFonts.Helvetica) });
  await extra?.(doc);
  return Buffer.from(await doc.save({ useObjectStreams }));
}

const contains = async (bytes: Buffer, word: RegExp) => {
  const doc = await PDFDocument.load(bytes);
  return doc.context.enumerateIndirectObjects().some(([, o]) => word.test(o.toString()));
};

test("an ordinary PDF is stored byte for byte", async () => {
  for (const streams of [true, false]) {
    const input = await card(undefined, streams);
    const res = await sanitizeIdPdf(input);
    assert.ok(res.ok && !res.cleaned && res.bytes.equals(input));
  }
});

test("scripts and attached files are removed and the page stays", async () => {
  for (const streams of [true, false]) {
    const input = await card(async (doc) => {
      doc.addJavaScript("hello", "app.alert('run')");
      await doc.attach(Buffer.from("MZ payload"), "tool.exe", { mimeType: "application/octet-stream" });
    }, streams);
    const res = await sanitizeIdPdf(input);
    assert.ok(res.ok && res.cleaned, JSON.stringify(res).slice(0, 200));
    assert.equal(await contains(res.bytes, /JavaScript|\/JS\b|EmbeddedFile|app\.alert/), false);
    assert.equal((await PDFDocument.load(res.bytes)).getPageCount(), 1);
  }
});

test("page actions and launch links are removed", async () => {
  const input = await card((doc) => {
    const page = doc.getPages()[0]!;
    const action = doc.context.obj({ S: "Launch", F: PDFString.of("cmd.exe") });
    const link = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 50, 50], A: action }));
    page.node.set(PDFName.of("Annots"), doc.context.obj([link]));
    page.node.set(PDFName.of("AA"), doc.context.obj({ O: { S: "JavaScript", JS: PDFString.of("app.alert(1)") } }));
  });
  const res = await sanitizeIdPdf(input);
  assert.ok(res.ok && res.cleaned);
  assert.equal(await contains(res.bytes, /Launch|JavaScript|cmd\.exe/), false);
});

test("password-protected, broken and bomb files are refused", async () => {
  const locked = Buffer.from("%PDF-1.6\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R /Encrypt 5 0 R >>\n%%EOF");
  const res = await sanitizeIdPdf(locked);
  assert.ok(!res.ok && /locked/.test(res.error));
  assert.equal((await sanitizeIdPdf(Buffer.from("%PDF-1.4\nnot really a pdf"))).ok, false);
  const bomb = deflateSync(Buffer.alloc(40 * 1024 * 1024, 32));
  const withBomb = Buffer.concat([
    Buffer.from(`%PDF-1.7\n1 0 obj\n<< /Type /ObjStm /N 1 /First 4 /Filter /FlateDecode /Length ${bomb.length} >>\nstream\n`),
    bomb,
    Buffer.from("\nendstream\nendobj\n%%EOF"),
  ]);
  const before = process.memoryUsage().rss;
  assert.equal((await sanitizeIdPdf(withBomb)).ok, false);
  assert.ok(process.memoryUsage().rss - before < 120 * 1024 * 1024);
});

/** A valid one-page PDF with one extra, hand-written stream object in front of its cross-reference table. */
async function withStream(dict: string, separator: string, body: Buffer) {
  const good = Buffer.from(await card(undefined, false)).toString("latin1");
  const at = good.lastIndexOf("xref");
  return Buffer.concat([
    Buffer.from(`${good.slice(0, at)}51 0 obj\n/FlateDecode\nendobj\n50 0 obj\n${dict}${separator}stream\n`, "latin1"),
    body,
    Buffer.from(`\nendstream\nendobj\n${good.slice(at)}`, "latin1"),
  ]);
}

test("bombs are refused however the file spells them", async () => {
  const plain = Buffer.alloc(64 * 1024 * 1024, 32);
  plain.write("7 0 <<>>");
  const z = deflateSync(plain);
  const head = `<< /Type /ObjStm /N 1 /First 4 /Length ${z.length}`;
  const cases = {
    "comment before stream": await withStream(`${head} /Filter /FlateDecode >>`, " %x\n", z),
    "obj inside a string": await withStream(`${head} /X ( obj) /Filter /FlateDecode >>`, "\n", z),
    "indirect filter": await withStream(`${head} /Filter 51 0 R >>`, "\n", z),
  };
  for (const [name, input] of Object.entries(cases)) {
    const before = process.memoryUsage().rss;
    assert.equal((await sanitizeIdPdf(input)).ok, false, name);
    assert.ok(process.memoryUsage().rss - before < 120 * 1024 * 1024, name);
  }
});

test("a cross-reference stream that claims a billion entries is refused", async () => {
  const input = await withStream("<< /Type /XRef /Size 1 /Index [0 1000000000] /W [1 2 1] /Length 4 >>", "\n", Buffer.from([1, 0, 0, 0]));
  const before = process.memoryUsage().rss;
  assert.equal((await sanitizeIdPdf(input)).ok, false);
  assert.ok(process.memoryUsage().rss - before < 120 * 1024 * 1024);
});

test("an action type written as a reference is still removed", async () => {
  for (const kind of ["Launch", "SubmitForm", "GoToR"]) {
    for (const streams of [true, false]) {
      const input = await card((doc) => {
        const type = doc.context.register(PDFName.of(kind));
        const action = { S: type, F: PDFString.of("cmd.exe") };
        const link = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 9, 9], A: action }));
        doc.getPages()[0]!.node.set(PDFName.of("Annots"), doc.context.obj([link]));
        doc.catalog.set(PDFName.of("OpenAction"), doc.context.obj(action));
      }, streams);
      const res = await sanitizeIdPdf(input);
      assert.ok(res.ok && res.cleaned, `${kind} ${streams}`);
      assert.equal(await contains(res.bytes, /cmd\.exe/), false, `${kind} ${streams}`);
    }
  }
});
