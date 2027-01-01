import { compressPhotoForUpload } from "@/lib/client-photo";
import { extractFromDocx, extractFromLegacyDoc, extractFromOdt } from "./office.ts";
import { recognizeCanvasesWithOcr } from "./ocr.ts";
export { prewarmBiodataOcrWorker } from "./ocr.ts";
import { extractFromPdfBytes, inspectCanvasQuality } from "./pdf.ts";
import { detectMagicFormat, extractTextFromHtml, extractTextFromRtf } from "./text-formats.ts";
export { detectMagicFormat };
import type {
  BiodataExtractionResult,
  ExtractedImageCandidate,
  ExtractionProgress,
  OcrLanguageMode,
} from "./types.ts";

export type {
  BiodataExtractionResult,
  ExtractedImageCandidate,
  ExtractionProgress,
  OcrLanguageMode,
} from "./types.ts";
export { extractFromDocx, extractFromLegacyDoc, extractFromOdt } from "./office.ts";
export { extractFromPdfBytes, reconstructPdfTextItems } from "./pdf.ts";
export { extractTextFromDocXml, extractTextFromHtml, extractTextFromOdtXml, extractTextFromRtf } from "./text-formats.ts";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

async function readDataUrlDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve({ width: el.naturalWidth, height: el.naturalHeight });
    el.onerror = () => reject(new Error("Image decode failed"));
    el.src = dataUrl;
  });
}

/**
 * Compresses any uploaded photo/image into an ExtractedImageCandidate ready for portrait preview and upload.
 */
export async function preparePortraitFileCandidate(
  file: File,
  opts: {
    maxSide?: number;
    targetBytes?: number;
    sourceLabel?: string;
    autoSelected?: boolean;
    score?: number;
  } = {}
): Promise<ExtractedImageCandidate & { dims: { width: number; height: number } }> {
  const prepared = await compressPhotoForUpload(file, {
    maxSide: opts.maxSide ?? 900,
    targetBytes: opts.targetBytes ?? 420 * 1024,
  });
  const dims = await readDataUrlDimensions(prepared.dataUrl);
  return {
    id: `photo-${Math.random().toString(36).slice(2, 8)}`,
    file: prepared.file,
    dataUrl: prepared.dataUrl,
    width: dims.width,
    height: dims.height,
    sizeBytes: prepared.file.size,
    sourceLabel: opts.sourceLabel ?? file.name,
    autoSelected: opts.autoSelected ?? true,
    score: opts.score ?? 85,
    dims,
  };
}

/** Rotates an ExtractedImageCandidate 90 degrees clockwise inside the browser cleanly. */
export async function rotatePortraitCandidate90(
  cand: ExtractedImageCandidate
): Promise<ExtractedImageCandidate> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Image decode failed"));
    el.src = cand.dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalHeight || cand.height;
  canvas.height = img.naturalWidth || cand.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return cand;

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) return cand;
  const dataUrl = await new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onloadend = () => resolve(String(r.result ?? ""));
    r.readAsDataURL(blob);
  });

  return {
    ...cand,
    file: new File([blob], cand.file.name, { type: "image/jpeg" }),
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    sizeBytes: blob.size,
  };
}

async function compressRawBytesToCandidate(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  sourceLabel: string
): Promise<ExtractedImageCandidate | null> {
  if (typeof document === "undefined" || bytes.byteLength < 1024) return null;
  try {
    const rawFile = new File([Uint8Array.from(bytes)], filename, { type: mimeType });
    const cand = await preparePortraitFileCandidate(rawFile, { sourceLabel });
    if (cand.width < 150 || cand.height < 150) return null;
    const aspect = Math.max(cand.width / cand.height, cand.height / cand.width);
    if (aspect > 3.2) return null;

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode failed"));
      el.src = cand.dataUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = cand.width;
    canvas.height = cand.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      const q = inspectCanvasQuality(canvas);
      if (!q.isMeaningful) return null;
    }

    return {
      ...cand,
      autoSelected: cand.width >= 200 && cand.height >= 200,
      score: Math.min(100, Math.round(Math.min(cand.width, cand.height) / 8)) + 20,
    };
  } catch {
    return null;
  }
}

type ExtractDocument = typeof extractFromDocx;

interface EmbeddedPicture {
  bytes: Uint8Array;
  mime: string;
  /** Set when the picture also qualified as a photo candidate. */
  candidateId?: string;
}

/** A picture at its own resolution (capped for memory), on white. */
async function pictureCanvas(picture: EmbeddedPicture): Promise<HTMLCanvasElement | null> {
  const url = URL.createObjectURL(new Blob([Uint8Array.from(picture.bytes)], { type: picture.mime }));
  try {
    const el = await new Promise<HTMLImageElement | null>((resolve) => {
      const node = new Image();
      node.onload = () => resolve(node);
      node.onerror = () => resolve(null);
      node.src = url;
    });
    // Smaller than this it is a logo, a border or a passport photo, not a page.
    if (!el || Math.max(el.naturalWidth, el.naturalHeight) < 600) return null;
    const scale = Math.min(1, 2800 / Math.max(el.naturalWidth, el.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(el.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(el.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * A Word or OpenDocument file that is only a picture of the biodata (a phone photo pasted into a page) has no text of
 * its own, so the pictures are read instead. Pictures that turn out to be pages are not offered as profile photos.
 */
async function readDocument(
  bytes: Uint8Array,
  extract: ExtractDocument,
  format: string,
  options: { ocrLanguage?: OcrLanguageMode; onProgress?: (p: ExtractionProgress) => void }
): Promise<BiodataExtractionResult> {
  const pictures: EmbeddedPicture[] = [];
  const doc = await extract(bytes, async (raw, filename, mime, label) => {
    const candidate = await compressRawBytesToCandidate(raw, filename, mime, label);
    pictures.push({ bytes: raw, mime, candidateId: candidate?.id });
    return candidate;
  });
  const plain: BiodataExtractionResult = { text: doc.text, images: doc.images, format, usedOcr: false };
  const letters = (text: string) => text.match(/[A-Za-z0-9\u0900-\u097F]/g)?.length ?? 0;
  if (letters(doc.text) >= 60 || typeof document === "undefined") return plain;

  const pages = new Set<string>();
  const texts: string[] = [];
  for (const picture of [...pictures].sort((a, b) => b.bytes.length - a.bytes.length).slice(0, 3)) {
    const canvas = await pictureCanvas(picture);
    if (!canvas) continue;
    const text = await recognizeCanvasesWithOcr([canvas], { language: options.ocrLanguage, onProgress: options.onProgress });
    // A portrait gives a few stray marks; a biodata page gives sentences.
    if (letters(text) < 60) continue;
    if (picture.candidateId) pages.add(picture.candidateId);
    texts.push(text);
  }
  if (!texts.length) return plain;

  return {
    text: [doc.text, ...texts].filter(Boolean).join("\n"),
    images: doc.images.map((image) =>
      pages.has(image.id) ? { ...image, autoSelected: false, sourceLabel: "Biodata page (not a portrait)" } : image
    ),
    format: `${format} picture (OCR)`,
    usedOcr: true,
    confidenceNote: "Read from a picture inside the document — verify highlighted fields.",
  };
}

/**
 * Extracts structured text and compressed portrait candidates in-browser from `.pdf`, `.docx`,
 * `.odt`, `.doc`, `.rtf`, `.html`, `.txt`, `.csv`, or image biodata scans without exceeding Vercel limits.
 */
export async function extractBiodataFromFile(
  file: File,
  options: {
    ocrLanguage?: OcrLanguageMode;
    forceOcr?: boolean;
    onProgress?: (p: ExtractionProgress) => void;
  } = {}
): Promise<BiodataExtractionResult> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`File "${file.name}" exceeds the 25 MB browser intake limit.`);
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mime = (file.type || "").toLowerCase();

  options.onProgress?.({ phase: "reading", message: `Reading ${file.name}...`, percent: 5 });

  const headerBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const magic = detectMagicFormat(headerBytes);

  if (magic === "pdf" || ext === "pdf" || mime === "application/pdf") {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const pdfRes = await extractFromPdfBytes(bytes, options);
    options.onProgress?.({ phase: "done", message: "PDF extraction complete", percent: 100 });
    return {
      ...pdfRes,
      format: pdfRes.usedOcr ? "PDF (OCR)" : "PDF",
    };
  }

  if (magic === "ole2" || (magic !== "zip" && magic !== "rtf" && magic !== "image" && (ext === "doc" || mime === "application/msword"))) {
    options.onProgress?.({ phase: "parsing_office", message: "Reading legacy .doc OLE2 container...", percent: 40 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const docRes = extractFromLegacyDoc(bytes);
    options.onProgress?.({ phase: "done", message: ".doc extraction complete", percent: 100 });
    return {
      text: docRes.text,
      images: [],
      format: "Legacy Word (.doc)",
      usedOcr: false,
      confidenceNote: docRes.confidenceNote,
    };
  }

  if (magic === "rtf" || ext === "rtf" || mime.includes("rtf")) {
    const raw = await file.text();
    options.onProgress?.({ phase: "done", message: "RTF extraction complete", percent: 100 });
    return {
      text: extractTextFromRtf(raw),
      images: [],
      format: "Rich Text (.rtf)",
      usedOcr: false,
    };
  }

  if (
    magic === "zip" && ext !== "odt" && !mime.includes("opendocument.text") ||
    (magic === null && (ext === "docx" || mime.includes("wordprocessingml")))
  ) {
    options.onProgress?.({ phase: "parsing_office", message: "Reading .docx paragraphs, tables & photos...", percent: 40 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      const result = await readDocument(bytes, extractFromDocx, "Word (.docx)", options);
      options.onProgress?.({ phase: "done", message: ".docx extraction complete", percent: 100 });
      return result;
    } catch (docxErr) {
      // Misnamed .odt archive inside a generic ZIP container
      if (magic === "zip" && ext !== "docx") {
        const result = await readDocument(bytes, extractFromOdt, "OpenDocument (.odt)", options);
        options.onProgress?.({ phase: "done", message: ".odt extraction complete", percent: 100 });
        return result;
      }
      throw docxErr;
    }
  }

  if (ext === "odt" || mime.includes("opendocument.text")) {
    options.onProgress?.({ phase: "parsing_office", message: "Reading .odt document...", percent: 40 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await readDocument(bytes, extractFromOdt, "OpenDocument (.odt)", options);
    options.onProgress?.({ phase: "done", message: ".odt extraction complete", percent: 100 });
    return result;
  }

  if (ext === "html" || ext === "htm" || mime === "text/html") {
    const raw = await file.text();
    options.onProgress?.({ phase: "done", message: "HTML extraction complete", percent: 100 });
    return {
      text: extractTextFromHtml(raw),
      images: [],
      format: "HTML",
      usedOcr: false,
    };
  }

  if (
    magic === "image" ||
    mime.startsWith("image/") ||
    ["jpg", "jpeg", "png", "webp", "bmp", "heic", "heif"].includes(ext)
  ) {
    options.onProgress?.({ phase: "running_ocr", message: "Reading biodata image...", percent: 18 });

    // Run portrait thumbnail compression in parallel with lossless image decoding for faster uploads.
    // Decode the ORIGINAL image up to 2200px so thin letters, colons, digits, & Devanagari stay razor-sharp.
    const isHeic = ["heic", "heif"].includes(ext) || mime.includes("heic") || mime.includes("heif");
    const preparedPromise = compressPhotoForUpload(file, { maxSide: 1400, targetBytes: 900 * 1024 });

    let ocrCanvas: HTMLCanvasElement | null = null;
    let origWidth = 0;
    let origHeight = 0;
    if (!isHeic && typeof document !== "undefined") {
      const objUrl = URL.createObjectURL(file);
      try {
        const origImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error("Native image decode failed"));
          el.src = objUrl;
        });
        origWidth = origImg.naturalWidth;
        origHeight = origImg.naturalHeight;
        const maxSide = 2450;
        const scale = Math.min(1, maxSide / Math.max(1, Math.max(origWidth, origHeight)));
        const cw = Math.max(1, Math.round(origWidth * scale));
        const ch = Math.max(1, Math.round(origHeight * scale));
        const c = document.createElement("canvas");
        c.width = cw;
        c.height = ch;
        const cCtx = c.getContext("2d");
        if (cCtx) {
          cCtx.fillStyle = "#ffffff";
          cCtx.fillRect(0, 0, cw, ch);
          cCtx.imageSmoothingEnabled = true;
          cCtx.imageSmoothingQuality = "high";
          cCtx.drawImage(origImg, 0, 0, cw, ch);
          ocrCanvas = c;
        }
      } catch {
        ocrCanvas = null;
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }

    const prepared = await preparedPromise;

    if (!ocrCanvas) {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Could not decode biodata image."));
        el.src = prepared.dataUrl;
      });
      origWidth = img.naturalWidth;
      origHeight = img.naturalHeight;
      const fallbackCanvas = document.createElement("canvas");
      fallbackCanvas.width = origWidth;
      fallbackCanvas.height = origHeight;
      const ctx = fallbackCanvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable in this browser.");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
      ctx.drawImage(img, 0, 0);
      ocrCanvas = fallbackCanvas;
    }

    let ocrMeta: { avgConfidence: number; passesUsed: number } | null = null;
    const text = await recognizeCanvasesWithOcr([ocrCanvas], {
      language: options.ocrLanguage,
      onProgress: options.onProgress,
      onMeta: (m) => {
        ocrMeta = m;
      },
    });
    options.onProgress?.({ phase: "done", message: "Image OCR complete", percent: 100 });
    const meta = ocrMeta as { avgConfidence: number; passesUsed: number } | null;

    return {
      text,
      images: [
        {
          id: `img-scan-${Math.random().toString(36).slice(2, 8)}`,
          file: prepared.file,
          dataUrl: prepared.dataUrl,
          width: origWidth,
          height: origHeight,
          sizeBytes: prepared.file.size,
          sourceLabel: "Uploaded image (check only if portrait)",
          autoSelected: false,
          score: 10,
        },
      ],
      format: "Image (OCR)",
      usedOcr: true,
      confidenceNote: meta
        ? `Multi-pass OCR (${meta.avgConfidence}% confidence, ${meta.passesUsed} pass${meta.passesUsed === 1 ? "" : "es"}) — verify highlighted fields.`
        : "Text read via multi-pass browser OCR — verify fields before saving.",
    };
  }

  // Fallback for .txt, .csv, or plain-text files
  const plainText = await file.text();
  options.onProgress?.({ phase: "done", message: "Text loaded", percent: 100 });
  return {
    text: plainText,
    images: [],
    format: ext === "csv" ? "CSV" : "Text",
    usedOcr: false,
  };
}
