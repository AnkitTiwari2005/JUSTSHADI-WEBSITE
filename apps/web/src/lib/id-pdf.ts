/**
 * Government ID PDFs are opened by staff, so anything in them that can run or carry a file is removed before storage.
 *
 * A file with nothing of that kind is kept byte for byte (a digital signature stays valid). Otherwise the pages alone
 * are copied into a new document, which leaves scripts, actions, attachments and forms behind. Password-protected and
 * unreadable files are refused: they cannot be checked, and staff could not open them either.
 *
 * This is defence in depth, not antivirus: ID files are also served only as downloads.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { inflateSync } from "node:zlib";
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFObjectStreamParser,
  PDFRef,
  PDFStream,
  PDFXRefStreamParser,
  type PDFContext,
  type PDFObject,
  type PDFRawStream,
} from "pdf-lib";

export type IdPdfResult = { ok: true; bytes: Buffer; cleaned: boolean } | { ok: false; error: string };

const UNREADABLE = "This PDF could not be checked. Please upload a clear photo of the ID (JPG or PNG) instead.";
const LOCKED = "This PDF is locked with a password or copy protection. Please upload an unlocked copy, or a clear photo of the ID (JPG or PNG).";

const RUNNING_ACTIONS = new Set(["JavaScript", "Launch", "SubmitForm", "ImportData", "GoToR", "GoToE", "Rendition", "Movie", "Sound"]);
const ACTIVE_KEYS = ["JS", "JavaScript", "AA", "XFA", "EF", "EmbeddedFiles", "RichMediaContent"];
const CARRIER_ANNOTS = new Set(["FileAttachment", "RichMedia", "Screen", "Movie", "Sound", "3D"]);
/** All the structural streams of one file, once inflated. An ID card needs a few KB; more is a decompression bomb. */
const MAX_INFLATED = 4 * 1024 * 1024;
const MAX_XREF_ENTRIES = 100_000;

/** PDF names may spell characters as #xx: `/J#61vaScript` is `/JavaScript`. */
const decodeNames = (text: string) => text.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));

/*
 * The parser inflates object and cross-reference streams as it meets them, with no size limit of its own. The limit is
 * put on those two entry points, so it sees exactly the bytes the parser is about to decode, however the file spells
 * them. Outside `sanitizeIdPdf` (no store) they behave as before.
 */
const budget = new AsyncLocalStorage<{ left: number; refused: boolean }>();

function admit(stream: PDFRawStream): void {
  const state = budget.getStore();
  if (!state) return;
  try {
    const filter = stream.dict.lookup(PDFName.of("Filter"));
    const filters = filter instanceof PDFArray ? filter.asArray().map((_, i) => filter.lookup(i)) : filter ? [filter] : [];
    if (filters.length > 1 || (filters.length === 1 && filters[0] !== PDFName.of("FlateDecode"))) throw new Error("filter");
    const size = filters.length
      ? inflateSync(stream.contents, { maxOutputLength: Math.max(1, state.left) }).length
      : stream.contents.length;
    state.left -= size;
    if (state.left < 0) throw new Error("size");
  } catch (err) {
    // The parser may swallow this and carry on without the stream, so the refusal is also remembered.
    state.refused = true;
    throw err;
  }
}

/** A cross-reference stream says how many entries it has; the parser believes it, even past the end of its data. */
function admitEntries(stream: PDFRawStream): void {
  const state = budget.getStore();
  if (!state) return;
  const index = stream.dict.lookup(PDFName.of("Index"));
  const counts =
    index instanceof PDFArray
      ? index.asArray().map((_, i) => index.lookup(i)).filter((_, i) => i % 2 === 1)
      : [stream.dict.lookup(PDFName.of("Size"))];
  let total = 0;
  for (const count of counts) total += count instanceof PDFNumber ? Math.max(0, count.asNumber()) : Infinity;
  if (!(total <= MAX_XREF_ENTRIES)) {
    state.refused = true;
    throw new Error("xref entries");
  }
}

const openObjectStream = PDFObjectStreamParser.forStream;
PDFObjectStreamParser.forStream = (stream, shouldWaitForTick) => {
  admit(stream);
  return openObjectStream(stream, shouldWaitForTick);
};
const openXRefStream = PDFXRefStreamParser.forStream;
PDFXRefStreamParser.forStream = (stream) => {
  admit(stream);
  admitEntries(stream);
  return openXRefStream(stream);
};

/** The file's text outside stream bodies. */
function outsideStreams(buf: Buffer): string {
  const text = buf.toString("latin1");
  const kept: string[] = [];
  let at = 0;
  const opener = />>\s*stream(\r\n|\n|\r)/g;
  for (let m = opener.exec(text); m; m = opener.exec(text)) {
    const bodyEnd = text.indexOf("endstream", m.index + m[0].length);
    if (bodyEnd < 0) break;
    kept.push(text.slice(at, m.index + 2));
    at = bodyEnd;
    opener.lastIndex = bodyEnd;
  }
  kept.push(text.slice(at));
  return decodeNames(kept.join(" "));
}

/** A name, following a reference: `/S 9 0 R` says the same thing as `/S /Launch`. */
const nameOf = (context: PDFContext, value: PDFObject | undefined) => {
  const target = value instanceof PDFRef ? context.lookup(value) : value;
  return target instanceof PDFName ? target.decodeText() : "";
};

function isActive(context: PDFContext, value: PDFObject, depth = 0): boolean {
  if (depth > 40) return true;
  if (value instanceof PDFStream) return isActive(context, value.dict, depth + 1);
  if (value instanceof PDFArray) return value.asArray().some((v) => isActive(context, v, depth + 1));
  if (!(value instanceof PDFDict)) return false;
  for (const [key, child] of value.entries()) {
    const name = key.decodeText();
    if (ACTIVE_KEYS.includes(name)) return true;
    if (name === "S" && RUNNING_ACTIONS.has(nameOf(context, child))) return true;
    if (name === "Type" && nameOf(context, child) === "EmbeddedFile") return true;
    if (name === "Subtype" && CARRIER_ANNOTS.has(nameOf(context, child))) return true;
    if (isActive(context, child, depth + 1)) return true;
  }
  return false;
}

const hasActiveObjects = (doc: PDFDocument) => doc.context.enumerateIndirectObjects().some(([, object]) => isActive(doc.context, object));

/** Copies the pages, without page actions, annotation actions or file-carrying annotations. */
async function pagesOnly(doc: PDFDocument): Promise<Buffer> {
  for (const page of doc.getPages()) {
    page.node.delete(PDFName.of("AA"));
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--) {
      const annot = annots.lookup(i);
      if (!(annot instanceof PDFDict) || CARRIER_ANNOTS.has(nameOf(doc.context, annot.get(PDFName.of("Subtype"))))) {
        annots.remove(i);
        continue;
      }
      // Parent leads back to the form field tree, which can carry its own scripts.
      for (const key of ["A", "AA", "PA", "Parent"]) annot.delete(PDFName.of(key));
    }
  }
  const out = await PDFDocument.create({ updateMetadata: false });
  for (const page of await out.copyPages(doc, doc.getPageIndices())) out.addPage(page);
  return Buffer.from(await out.save());
}

export async function sanitizeIdPdf(input: Buffer): Promise<IdPdfResult> {
  const visible = outsideStreams(input);
  if (/\/Encrypt\s+(\d+\s+\d+\s+R|<<)/.test(visible)) return { ok: false, error: LOCKED };
  const state = { left: MAX_INFLATED, refused: false };
  return budget.run(state, async () => {
    try {
      const doc = await PDFDocument.load(input, { updateMetadata: false });
      if (state.refused || doc.getPageCount() === 0) return { ok: false, error: UNREADABLE };
      // The text check catches a definition that a later duplicate hides from the parser but not from a viewer.
      const suspicious = /\/(JavaScript|JS|Launch|SubmitForm|ImportData|GoToR|GoToE|EmbeddedFile|RichMedia|XFA)(?![A-Za-z0-9])/.test(visible);
      if (!suspicious && !hasActiveObjects(doc)) return { ok: true, bytes: input, cleaned: false };
      const bytes = await pagesOnly(doc);
      // Our own output gets a fresh allowance: it was written here from what was already admitted.
      state.left = MAX_INFLATED;
      const clean = await PDFDocument.load(bytes, { updateMetadata: false });
      if (state.refused || hasActiveObjects(clean)) return { ok: false, error: UNREADABLE };
      return { ok: true, bytes, cleaned: true };
    } catch (err) {
      const locked = err instanceof Error && /encrypt/i.test(err.message);
      return { ok: false, error: locked ? LOCKED : UNREADABLE };
    }
  });
}
