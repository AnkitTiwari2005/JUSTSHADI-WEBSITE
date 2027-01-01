import { strFromU8, unzipSync } from "fflate";
import * as CFB from "cfb";
import { extractTextFromDocXml, extractTextFromOdtXml } from "./text-formats.ts";
import type { ExtractedImageCandidate, ImageCompressFn } from "./types.ts";

const MAX_ARCHIVE_BYTES = 25 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 300;
const MAX_XML_BYTES = 6 * 1024 * 1024;
const MAX_MEDIA_BYTES = 12 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED = 40 * 1024 * 1024;

function unzipSafeArchive(bytes: Uint8Array): Record<string, Uint8Array> {
  if (bytes.byteLength > MAX_ARCHIVE_BYTES) {
    throw new Error("Document archive exceeds 25 MB limit.");
  }
  let entryCount = 0;
  let totalUncompressed = 0;

  return unzipSync(bytes, {
    filter: (file) => {
      entryCount++;
      if (entryCount > MAX_ARCHIVE_ENTRIES) {
        throw new Error("Archive contains too many internal entries (possible ZIP bomb).");
      }
      const origSize = file.originalSize ?? 0;
      const isXml = /\.xml$/i.test(file.name);
      const isMedia = /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);
      if (!isXml && !isMedia) return false;

      if (isXml && origSize > MAX_XML_BYTES) {
        throw new Error("Archive XML payload exceeds safe 6 MB limit.");
      }
      if (isMedia && origSize > MAX_MEDIA_BYTES) return false;

      totalUncompressed += origSize;
      if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED) {
        throw new Error("Archive expanded size exceeds safe 40 MB limit.");
      }
      return true;
    },
  });
}

/**
 * Extracts text (headers, body tables, paragraphs, Word shapes/textboxes, footers) and
 * embedded portrait media from `.docx` Word documents without external APIs or server uploads.
 */
export async function extractFromDocx(
  bytes: Uint8Array,
  compressImageFn?: ImageCompressFn
): Promise<{ text: string; images: ExtractedImageCandidate[] }> {
  const files = unzipSafeArchive(bytes);

  const xmlNames = Object.keys(files).filter((name) =>
    /^word\/(header\d*|document|footer\d*|footnotes|endnotes)\.xml$/i.test(name)
  );
  if (xmlNames.length === 0) {
    throw new Error("Invalid .docx file: word/document.xml not found.");
  }

  xmlNames.sort((a, b) => {
    const rank = (n: string) =>
      n.includes("header") ? 0 : n.endsWith("document.xml") ? 1 : 2;
    return rank(a) - rank(b) || a.localeCompare(b);
  });

  const sections = xmlNames
    .map((name) => extractTextFromDocXml(strFromU8(files[name]!)))
    .filter((s) => s.trim().length > 0);

  const images: ExtractedImageCandidate[] = [];
  if (compressImageFn) {
    const mediaNames = Object.keys(files)
      .filter((name) => /^word\/media\/.+\.(jpe?g|png|webp|gif|bmp)$/i.test(name))
      .sort()
      .slice(0, 12);

    const extractedImgs = await Promise.all(
      mediaNames.map(async (name) => {
        const ext = name.split(".").pop()?.toLowerCase() ?? "jpeg";
        const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
        return compressImageFn(files[name]!, name.split("/").pop() ?? "portrait.jpg", mime, ".docx media");
      })
    );
    for (const candidate of extractedImgs) {
      if (candidate) images.push(candidate);
    }
  }

  return { text: sections.join("\n"), images };
}

/**
 * Extracts text and embedded images from OpenDocument Text (`.odt`) files.
 */
export async function extractFromOdt(
  bytes: Uint8Array,
  compressImageFn?: ImageCompressFn
): Promise<{ text: string; images: ExtractedImageCandidate[] }> {
  const files = unzipSafeArchive(bytes);
  const content = files["content.xml"];
  if (!content) {
    throw new Error("Invalid .odt file: content.xml not found.");
  }

  const textParts = [extractTextFromOdtXml(strFromU8(content))];
  if (files["styles.xml"]) {
    const styleText = extractTextFromOdtXml(strFromU8(files["styles.xml"]!));
    if (styleText) textParts.push(styleText);
  }

  const images: ExtractedImageCandidate[] = [];
  if (compressImageFn) {
    const mediaNames = Object.keys(files)
      .filter((name) => /^Pictures\/.+\.(jpe?g|png|webp|gif|bmp)$/i.test(name))
      .sort()
      .slice(0, 12);

    for (const name of mediaNames) {
      const ext = name.split(".").pop()?.toLowerCase() ?? "jpeg";
      const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
      const candidate = await compressImageFn(files[name]!, name.split("/").pop() ?? "portrait.jpg", mime, ".odt media");
      if (candidate) images.push(candidate);
    }
  }

  return { text: textParts.filter(Boolean).join("\n"), images };
}

/**
 * Extracts readable structured text from legacy Word 97-2003 OLE2 binary (`.doc`) files
 * using `cfb` container parsing + Word FIB encryption checks + UTF-16LE / Windows-1252 run cleanup.
 */
export function extractFromLegacyDoc(bytes: Uint8Array): { text: string; confidenceNote?: string } {
  const container = CFB.read(bytes, { type: "array" });
  const wordDoc = CFB.find(container, "/WordDocument") ?? CFB.find(container, "WordDocument");
  if (!wordDoc || !wordDoc.content) {
    throw new Error("Unable to read WordDocument stream in legacy .doc file.");
  }

  const stream = Uint8Array.from(wordDoc.content);
  if (stream.length >= 12 && (stream[0x0b]! & 0x01) !== 0) {
    throw new Error("This legacy .doc file is password-protected/encrypted. Re-save as .docx or .pdf to import.");
  }

  // Word Binary stores FIB (1.5KB-2KB header) followed by Windows-1252 and/or UTF-16LE text runs
  const asciiRuns: string[] = [];
  let curBytes: number[] = [];
  const flushAscii = () => {
    if (curBytes.length >= 4) {
      try {
        const s = new TextDecoder("windows-1252").decode(new Uint8Array(curBytes));
        asciiRuns.push(s);
      } catch {
        // ignore invalid slice
      }
    }
    curBytes = [];
  };

  for (let i = 0; i < stream.length; i++) {
    const b = stream[i]!;
    if (b === 0x0d || b === 0x0a) {
      curBytes.push(0x0a);
    } else if (b === 0x09 || b === 0x07) {
      curBytes.push(0x09);
    } else if ((b >= 0x20 && b <= 0x7e) || b >= 0xa0) {
      curBytes.push(b);
    } else {
      flushAscii();
    }
  }
  flushAscii();

  // Also scan UTF-16LE runs for bilingual / Unicode Word 97-2003 documents
  const utf16Runs: string[] = [];
  let u16: number[] = [];
  const flushU16 = () => {
    if (u16.length >= 4) utf16Runs.push(String.fromCharCode(...u16));
    u16 = [];
  };
  for (let i = 0; i + 1 < stream.length; i += 2) {
    const code = stream[i]! | (stream[i + 1]! << 8);
    if (code === 0x000d || code === 0x000a) u16.push(0x0a);
    else if (code === 0x0009 || code === 0x0007) u16.push(0x09);
    else if (
      (code >= 0x0020 && code <= 0x007e) ||
      (code >= 0x0900 && code <= 0x097f)
    ) {
      u16.push(code);
    } else {
      flushU16();
    }
  }
  flushU16();

  const noiseLine = /^(Microsoft\s+Word|WordDocument|Normal\.dot|Heading\s*\d|Times New Roman|Calibri|Cambria|Arial|HYPERLINK|EMBED|PAGE|Root Entry|bjbj)/i;
  const cleanLines = [...utf16Runs.join("\n").split("\n"), ...asciiRuns.join("\n").split("\n")]
    .map((l) => l.replace(/[\u0000-\u0008\u000B-\u001F]/g, " ").replace(/\s+$/g, ""))
    .filter((l) => l.trim().length >= 2 && /[A-Za-z0-9\u0900-\u097F]{2}/.test(l) && !noiseLine.test(l.trim()));

  // Deduplicate exact repeated lines from mixed scans while keeping order
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const l of cleanLines) {
    const k = l.trim();
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(l);
    }
  }

  return {
    text: unique.join("\n"),
    confidenceNote: "Extracted from legacy .doc binary — verify extracted lines before saving.",
  };
}
