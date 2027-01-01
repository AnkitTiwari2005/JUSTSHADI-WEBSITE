import { isLegacyPdfBrowser, MAX_POST_PDF_PREVIEW_BYTES } from "../browser-pdf-compat.ts";
import { fetchServerPdfPreview } from "../client-pdf-preview-cache.ts";
import { ensurePdfjsPolyfills } from "../pdfjs-polyfills.ts";
import { isCanvasMostlyBlank, recognizeCanvasesWithOcr } from "./ocr.ts";
import type { ExtractedImageCandidate, ExtractionProgress, OcrLanguageMode } from "./types.ts";

export interface PdfTextLikeItem {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
}

const SCANNER_NOISE_RE =
  /\b(scanned\s+(?:with|by)\s+(?:camscanner|adobe\s*scan|microsoft\s*lens|tapscanner|kaagaz|vflat)|created\s+(?:with|by)\s+canva|this\s+(?:hindu|jain|sikh|muslim|christian)?\s*marriage\s+biodata\s+is\s+created\s+using(?:\s+the\s+website)?\s*[\w.-]*|englishbiodata\.com|mybiodata\.in|biodatamaker\.\w+|powered\s+by\s+[a-z]+|page\s+\d+\s+of\s+\d+)\b/gi;
const BIODATA_CUE_RE =
  /\b(name|dob|birth|age|height|weight|gotra|caste|community|religion|father|mother|sibling|brother|sister|mobile|phone|contact|education|qualification|occupation|income|salary|address|complexion|manglik|rashi|nakshatra|जन्म|नाम|गोत्र|पिता|माता|मोबाइल|शिक्षा)\b|\b[6-9]\d{9}\b/i;

/**
 * Decides whether a PDF's text layer is actually a scan (including CamScanner/Canva watermarks
 * that contain >50 junk characters but no real biodata content).
 */
export function shouldRunPdfOcr(combinedText: string, hasImageObjects = false): boolean {
  const cleaned = combinedText.replace(SCANNER_NOISE_RE, " ").trim();
  const alnumCount = (cleaned.match(/[A-Za-z0-9\u0900-\u097F]/g) ?? []).length;
  if (alnumCount < 50) return true;
  const hasCue = BIODATA_CUE_RE.test(cleaned);
  if (!hasCue && alnumCount < 160) return true;
  if (hasImageObjects && !hasCue && alnumCount < 220) return true;
  return false;
}

const OPS_PAINT_IMAGE_MASK_XOBJECT = 83;
const OPS_PAINT_IMAGE_XOBJECT = 85;
const OPS_PAINT_INLINE_IMAGE_XOBJECT = 86;

const MIN_PORTRAIT_DIM = 150;
const MAX_ASPECT_RATIO = 3.2;

/**
 * Reconstructs natural reading order and column tab stops from PDF.js positioned text items,
 * preserving left-column / right-column gaps (`\t`) so label-value tables stay aligned.
 */
export function reconstructPdfTextItems(items: PdfTextLikeItem[]): string {
  interface BoxItem {
    text: string;
    x: number;
    y: number;
    w: number;
    h: number;
    hasEOL?: boolean;
  }

  const boxes: BoxItem[] = [];
  for (const it of items) {
    const raw = (it.str ?? "").replace(/：/g, ":");
    if (!raw.trim()) continue;
    const tr = Array.isArray(it.transform) ? it.transform : [1, 0, 0, 10, 0, 0];
    const x = Number(tr[4] ?? 0);
    const y = Number(tr[5] ?? 0);
    const h = Math.max(8, Math.abs(Number(tr[3] ?? 0)) || Number(it.height ?? 0) || 10);
    const w = Math.max(1, Number(it.width ?? 0) || raw.length * h * 0.48);
    boxes.push({ text: raw, x, y, w, h, hasEOL: it.hasEOL });
  }

  if (boxes.length === 0) return "";

  const sortedHeights = boxes.map((b) => b.h).sort((a, b) => a - b);
  const medianH = sortedHeights[Math.floor(sortedHeights.length / 2)] ?? 10;
  const rowTol = Math.max(3, medianH * 0.45);

  // Sort top-to-bottom (PDF origin is bottom-left, so descending Y), then left-to-right
  boxes.sort((a, b) => b.y - a.y || a.x - b.x);

  const rows: BoxItem[][] = [];
  let currentRow: BoxItem[] = [];
  let currentRowY = boxes[0]!.y;

  for (const box of boxes) {
    if (Math.abs(box.y - currentRowY) <= rowTol) {
      currentRow.push(box);
    } else {
      rows.push(currentRow);
      currentRow = [box];
      currentRowY = box.y;
    }
  }
  if (currentRow.length > 0) rows.push(currentRow);

  const lines: string[] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    let line = "";
    let prevEndX = row[0]!.x;
    let prevAvgChar = medianH * 0.48;

    for (let i = 0; i < row.length; i++) {
      const box = row[i]!;
      const cleaned = box.text.replace(/\u00A0/g, " ");
      if (i > 0) {
        const gap = box.x - prevEndX;
        if (gap > Math.max(14, prevAvgChar * 2.5)) {
          line += "\t";
        } else if (gap > prevAvgChar * 0.22 && !line.endsWith(" ") && !cleaned.startsWith(" ")) {
          line += " ";
        }
      }
      line += cleaned;
      prevEndX = Math.max(prevEndX, box.x + box.w);
      prevAvgChar = cleaned.trim().length > 0 ? Math.max(3, box.w / cleaned.length) : medianH * 0.48;
    }
    const trimmed = line
      .replace(/^[\u2022\u25AA\u25CF\u25E6\u25C6\u2756\u27A2\u27A4\u2023\u2043■□●○★☆]+\s*/, "")
      .replace(/\t+/g, "\t")
      .trim();
    if (trimmed) lines.push(trimmed);
  }

  return lines.join("\n");
}

interface RawPdfImageObj {
  width?: number;
  height?: number;
  kind?: number;
  data?: Uint8Array | Uint8ClampedArray;
  bitmap?: ImageBitmap;
}

function drawPdfImageToCanvas(obj: RawPdfImageObj, maxSide = 900): HTMLCanvasElement | null {
  const w = obj.width ?? obj.bitmap?.width ?? 0;
  const h = obj.height ?? obj.bitmap?.height ?? 0;
  if (w < MIN_PORTRAIT_DIM || h < MIN_PORTRAIT_DIM) return null;

  const aspect = Math.max(w / h, h / w);
  if (aspect > MAX_ASPECT_RATIO) return null;

  const scale = Math.min(1, maxSide / Math.max(w, h));
  const outW = Math.max(1, Math.round(w * scale));
  const outH = Math.max(1, Math.round(h * scale));

  // Fast path: draw ImageBitmap straight at target size (avoids giant 24MP intermediate canvas)
  if (obj.bitmap) {
    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) return null;
    outCtx.fillStyle = "#ffffff";
    outCtx.fillRect(0, 0, outW, outH);
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(obj.bitmap, 0, 0, outW, outH);
    return outCanvas;
  }

  if (!obj.data || obj.kind === 1) return null;
  const isRgba = obj.kind === 3 && obj.data.length >= w * h * 4;
  const isRgb = !isRgba && obj.data.length >= w * h * 3;
  if (!isRgba && !isRgb) return null;

  // Fast direct downsampler for huge embedded phone scans (>3.5MP) — avoids allocating 88MB RGBA buffers
  // and keeps the main thread responsive on older Windows 7 / dual-core office PCs.
  if (scale < 1 && w * h > 3_500_000) {
    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) return null;
    const rgba = new Uint8ClampedArray(outW * outH * 4);
    const ch = isRgba ? 4 : 3;
    const ratioX = w / outW;
    const ratioY = h / outH;
    const avg2x2 = ratioX >= 1.8 && ratioY >= 1.8;
    for (let dy = 0; dy < outH; dy++) {
      const sy0 = Math.min(h - 1, Math.floor(dy * ratioY));
      const sy1 = avg2x2 ? Math.min(h - 1, sy0 + Math.floor(ratioY * 0.5)) : sy0;
      const dstRow = dy * outW * 4;
      for (let dx = 0; dx < outW; dx++) {
        const sx0 = Math.min(w - 1, Math.floor(dx * ratioX));
        const d = dstRow + dx * 4;
        if (avg2x2) {
          const sx1 = Math.min(w - 1, sx0 + Math.floor(ratioX * 0.5));
          const p00 = (sy0 * w + sx0) * ch;
          const p01 = (sy0 * w + sx1) * ch;
          const p10 = (sy1 * w + sx0) * ch;
          const p11 = (sy1 * w + sx1) * ch;
          rgba[d] = (obj.data[p00]! + obj.data[p01]! + obj.data[p10]! + obj.data[p11]!) >> 2;
          rgba[d + 1] = (obj.data[p00 + 1]! + obj.data[p01 + 1]! + obj.data[p10 + 1]! + obj.data[p11 + 1]!) >> 2;
          rgba[d + 2] = (obj.data[p00 + 2]! + obj.data[p01 + 2]! + obj.data[p10 + 2]! + obj.data[p11 + 2]!) >> 2;
          rgba[d + 3] = 255;
        } else {
          const s = (sy0 * w + sx0) * ch;
          rgba[d] = obj.data[s]!;
          rgba[d + 1] = obj.data[s + 1]!;
          rgba[d + 2] = obj.data[s + 2]!;
          rgba[d + 3] = isRgba ? obj.data[s + 3]! : 255;
        }
      }
    }
    outCtx.putImageData(new ImageData(rgba, outW, outH), 0, 0);
    return outCanvas;
  }

  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = w;
  srcCanvas.height = h;
  const srcCtx = srcCanvas.getContext("2d");
  if (!srcCtx) return null;

  const rgba = new Uint8ClampedArray(w * h * 4);
  if (isRgba) {
    rgba.set(obj.data.subarray(0, w * h * 4));
  } else {
    for (let p = 0, s = 0, d = 0; p < w * h; p++, s += 3, d += 4) {
      rgba[d] = obj.data[s]!;
      rgba[d + 1] = obj.data[s + 1]!;
      rgba[d + 2] = obj.data[s + 2]!;
      rgba[d + 3] = 255;
    }
  }
  srcCtx.putImageData(new ImageData(rgba, w, h), 0, 0);

  if (scale === 1) return srcCanvas;
  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) return srcCanvas;
  outCtx.fillStyle = "#ffffff";
  outCtx.fillRect(0, 0, outW, outH);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(srcCanvas, 0, 0, outW, outH);
  return outCanvas;
}

async function fetchServerPageCanvas(
  bytes: Uint8Array,
  pageNum: number,
  fallbackPageCount: number
): Promise<HTMLCanvasElement | null> {
  if (typeof window === "undefined" || typeof fetch === "undefined") return null;
  if (bytes.byteLength > MAX_POST_PDF_PREVIEW_BYTES) return null;
  try {
    const entry = await fetchServerPdfPreview({
      bytes,
      page: pageNum,
      width: 1500,
      timeoutMs: 9000,
      fallbackPageCount,
    });
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Preview image decode failed"));
      el.src = entry.objectUrl;
    });
    const cw = Math.max(1, img.naturalWidth);
    const ch = Math.max(1, img.naturalHeight);
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    return c;
  } catch {
    return null;
  }
}

/**
 * Evaluates visual variance, blank/white-mask ratio, and perceptual 8x8 hash to filter out
 * template white pages and deduplicate repeated website watermarks/logos.
 */
export function inspectCanvasQuality(canvas: HTMLCanvasElement): {
  isMeaningful: boolean;
  fingerprint: string;
  variance: number;
} {
  const thumb = document.createElement("canvas");
  thumb.width = 16;
  thumb.height = 16;
  const ctx = thumb.getContext("2d");
  if (!ctx) return { isMeaningful: true, fingerprint: `${canvas.width}x${canvas.height}`, variance: 500 };

  ctx.drawImage(canvas, 0, 0, 16, 16);
  const { data } = ctx.getImageData(0, 0, 16, 16);

  let sum = 0;
  let sumSq = 0;
  let nearWhite = 0;
  const lums: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    lums.push(lum);
    sum += lum;
    sumSq += lum * lum;
    if (r > 242 && g > 242 && b > 242) nearWhite++;
  }

  const n = lums.length || 1;
  const mean = sum / n;
  const variance = Math.max(0, sumSq / n - mean * mean);
  const whiteRatio = nearWhite / n;
  const isMeaningful = variance >= 150 && whiteRatio < 0.9;

  // Compact 8x8 quantized grayscale signature for duplicate logo detection
  const bins: number[] = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const idx = y * 2 * 16 + x * 2;
      bins.push(Math.round((lums[idx] ?? 0) / 16));
    }
  }
  return { isMeaningful, fingerprint: bins.join(","), variance };
}

async function encodeCanvasToJpegCandidate(
  canvas: HTMLCanvasElement,
  idx: number,
  pageNum: number,
  sourceLabel: string,
  origWidth: number,
  origHeight: number,
  variance: number
): Promise<ExtractedImageCandidate | null> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) return null;
  const dataUrl = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(blob);
  });

  const isPortraitRatio = origHeight >= origWidth * 0.8 && origHeight <= origWidth * 2.2;
  const score =
    Math.min(100, Math.round(Math.min(origWidth, origHeight) / 8)) +
    (isPortraitRatio ? 30 : 0) +
    (variance > 600 ? 15 : 0);

  return {
    id: `pdf-p${pageNum}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
    file: new File([blob], `biodata-photo-${pageNum}-${idx}.jpg`, { type: "image/jpeg" }),
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    sizeBytes: blob.size,
    sourceLabel,
    autoSelected: origWidth >= 200 && origHeight >= 200,
    score,
  };
}

/**
 * Extracts coordinate-aligned text + clean deduplicated portrait images from any PDF in-browser,
 * falling back cleanly to multi-pass sharpened Tesseract OCR if text layer is empty or scanned.
 * For image-wrapped PDFs ("made a PDF of an image"), directly extracts the full-resolution
 * embedded scan when unrotated and aspect-matched so zero double-resampling blur occurs.
 */
export async function extractFromPdfBytes(
  bytes: Uint8Array,
  options: {
    ocrLanguage?: OcrLanguageMode;
    forceOcr?: boolean;
    onProgress?: (p: ExtractionProgress) => void;
  } = {}
): Promise<{
  text: string;
  images: ExtractedImageCandidate[];
  pageCount: number;
  usedOcr: boolean;
  confidenceNote?: string;
}> {
  options.onProgress?.({ phase: "parsing_pdf", message: "Loading PDF text & layout engine...", percent: 8 });

  ensurePdfjsPolyfills();
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    const origin = window.location.origin;
    pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/workers/pdf.worker.min.mjs`;
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const isLegacyBrowser = typeof window !== "undefined" && isLegacyPdfBrowser();
  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(0),
    verbosity: 0,
    ...(isLegacyBrowser
      ? {
          disableFontFace: true,
          useSystemFonts: false,
          disableAutoFetch: true,
          isOffscreenCanvasSupported: false,
          isImageDecoderSupported: false,
          useWasm: false,
        }
      : {}),
    ...(origin
      ? {
          cMapUrl: `${origin}/workers/pdfjs-cmaps/`,
          cMapPacked: true,
          standardFontDataUrl: `${origin}/workers/pdfjs-standard-fonts/`,
          wasmUrl: `${origin}/workers/pdfjs-wasm/`,
          iccUrl: `${origin}/workers/pdfjs-iccs/`,
        }
      : {}),
  });
  const doc = await loadingTask.promise;

  try {
    const maxPages = Math.min(doc.numPages, 20);
    const pageTexts: string[] = [];
    const rawImages: Array<{
      obj: RawPdfImageObj;
      pageNum: number;
      idx: number;
    }> = [];

    for (let p = 1; p <= maxPages; p++) {
      options.onProgress?.({
        phase: "parsing_pdf",
        message: `Reading PDF page ${p} of ${maxPages}...`,
        percent: Math.round(12 + (p / maxPages) * 45),
      });

      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const reconstructed = reconstructPdfTextItems(tc.items as PdfTextLikeItem[]);
      if (reconstructed) pageTexts.push(reconstructed);

      if (p <= 10) {
        const opList = await page.getOperatorList();
        const seenNames = new Set<string>();
        const pendingNames: string[] = [];
        for (let i = 0; i < opList.fnArray.length; i++) {
          const fn = opList.fnArray[i];
          if (fn === OPS_PAINT_IMAGE_XOBJECT) {
            const name = String(opList.argsArray[i]?.[0] ?? "");
            if (name && !seenNames.has(name)) {
              seenNames.add(name);
              pendingNames.push(name);
            }
          } else if (fn === OPS_PAINT_INLINE_IMAGE_XOBJECT) {
            const inlineObj = opList.argsArray[i]?.[0] as RawPdfImageObj | undefined;
            if (inlineObj) rawImages.push({ obj: inlineObj, pageNum: p, idx: rawImages.length + 1 });
          } else if (fn === OPS_PAINT_IMAGE_MASK_XOBJECT) {
            // Stencil masks ignored deliberately
          }
        }
        if (pendingNames.length > 0) {
          const resolvedList = await Promise.all(
            pendingNames.map(
              (name) =>
                new Promise<RawPdfImageObj | null>((resolve) => {
                  const timer = setTimeout(() => resolve(null), 800);
                  try {
                    page.objs.get(name, (val: unknown) => {
                      clearTimeout(timer);
                      resolve((val as RawPdfImageObj) ?? null);
                    });
                  } catch {
                    clearTimeout(timer);
                    resolve(null);
                  }
                })
            )
          );
          for (const resolved of resolvedList) {
            if (resolved) rawImages.push({ obj: resolved, pageNum: p, idx: rawImages.length + 1 });
          }
        }
      }
    }

    let combinedText = pageTexts.join("\n").trim();
    let usedOcr = false;
    let confidenceNote: string | undefined;

    if ((options.forceOcr || shouldRunPdfOcr(combinedText, rawImages.length > 0)) && typeof document !== "undefined") {
      const ocrPageLimit = Math.min(doc.numPages, 6);
      const canvases: HTMLCanvasElement[] = [];

      // Fast path on Windows 7 / older Chrome (immune to client PDF.js page.render stalls).
      // Also shares page 1's cached HD JPEG directly with BiodataDocumentPane so zero double fetch occurs.
      if (isLegacyBrowser && bytes.byteLength <= MAX_POST_PDF_PREVIEW_BYTES) {
        options.onProgress?.({
          phase: "running_ocr",
          message: `Preparing crisp page${ocrPageLimit === 1 ? "" : "s"} for fast OCR...`,
          percent: 60,
        });
        for (let p = 1; p <= ocrPageLimit; p++) {
          const serverCanvas = await fetchServerPageCanvas(bytes, p, doc.numPages);
          if (serverCanvas) {
            canvases.push(serverCanvas);
            continue;
          }
          // Safe fallback if offline / server preview unavailable
          const page = await doc.getPage(p);
          const pageImgs = rawImages.filter((r) => {
            const w = r.obj.width ?? r.obj.bitmap?.width ?? 0;
            const h = r.obj.height ?? r.obj.bitmap?.height ?? 0;
            return r.pageNum === p && w >= 480 && h >= 480;
          });
          if (pageImgs.length === 1) {
            const direct = drawPdfImageToCanvas(pageImgs[0]!.obj, 2050);
            if (direct) {
              canvases.push(direct);
              continue;
            }
          }
          const baseVp = page.getViewport({ scale: 1 });
          const ocrScale = Math.min(2.6, Math.max(1.8, 1900 / Math.max(1, Math.max(baseVp.width, baseVp.height))));
          const viewport = page.getViewport({ scale: ocrScale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvas, canvasContext: ctx, viewport, intent: "print" }).promise;
            canvases.push(canvas);
          }
        }
      } else {
        for (let p = 1; p <= ocrPageLimit; p++) {
          options.onProgress?.({
            phase: "running_ocr",
            message: `Preparing crisp page ${p} of ${ocrPageLimit} for OCR...`,
            percent: Math.round(58 + (p / ocrPageLimit) * 10),
          });
          // Yield a frame so the progress message renders before canvas pixel work
          await new Promise((r) => setTimeout(r, 0));

          const page = await doc.getPage(p);
          const baseVp = page.getViewport({ scale: 1 });
          const pageRatio = baseVp.width / Math.max(1, baseVp.height);
          const pageRotation = ((page.rotate ?? 0) % 360 + 360) % 360;

          // Fast-path for image-wrapped PDFs ("person made a PDF of an image"): use the native embedded scan
          // directly when unrotated & aspect-matched (downsampled smoothly at <=2050px with zero blur).
          const pageImgs = rawImages.filter((r) => {
            const w = r.obj.width ?? r.obj.bitmap?.width ?? 0;
            const h = r.obj.height ?? r.obj.bitmap?.height ?? 0;
            return r.pageNum === p && w >= 480 && h >= 480;
          });
          let usedDirectScan = false;
          if (pageImgs.length === 1 && pageRotation === 0) {
            const sole = pageImgs[0]!.obj;
            const iw = sole.width ?? sole.bitmap?.width ?? 0;
            const ih = sole.height ?? sole.bitmap?.height ?? 0;
            const imgRatio = iw / Math.max(1, ih);
            if (Math.abs(imgRatio - pageRatio) / Math.max(pageRatio, 0.1) < 0.25) {
              const direct = drawPdfImageToCanvas(sole, 2400);
              if (direct && !isCanvasMostlyBlank(direct)) {
                canvases.push(direct);
                usedDirectScan = true;
              }
            }
          }

          if (!usedDirectScan) {
            // High-clarity ~300 DPI target (up to 2400px long side, 7.5M px ceiling) for razor-sharp small numbers & matras
            let ocrScale = Math.min(3.2, Math.max(2.1, 2400 / Math.max(1, Math.max(baseVp.width, baseVp.height))));
            const maxPx = 7_500_000;
            if (baseVp.width * ocrScale * baseVp.height * ocrScale > maxPx) {
              ocrScale = Math.sqrt(maxPx / Math.max(1, baseVp.width * baseVp.height));
            }
            const viewport = page.getViewport({ scale: ocrScale });
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(viewport.width));
            canvas.height = Math.max(1, Math.round(viewport.height));
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              const renderTask = page.render({ canvas, canvasContext: ctx, viewport, intent: "print" });
              let renderTimer: ReturnType<typeof setTimeout> | undefined;
              try {
                await Promise.race([
                  renderTask.promise,
                  new Promise<never>((_, reject) => {
                    renderTimer = setTimeout(() => {
                      try {
                        renderTask.cancel?.();
                      } catch {
                        // ignore cancel failure
                      }
                      reject(new Error("Browser PDF render timed out"));
                    }, 4500);
                  }),
                ]);
                if (!isCanvasMostlyBlank(canvas)) {
                  canvases.push(canvas);
                }
              } catch {
                // Automatic seamless fallback to server-side HD rasterizer if client render stalls or fails
                const serverCanvas = await fetchServerPageCanvas(bytes, p, doc.numPages);
                if (serverCanvas && !isCanvasMostlyBlank(serverCanvas)) {
                  canvases.push(serverCanvas);
                } else if (!isCanvasMostlyBlank(canvas)) {
                  canvases.push(canvas);
                }
              } finally {
                if (renderTimer) clearTimeout(renderTimer);
              }
            }
          }
        }
      }

      let ocrMeta: { avgConfidence: number; passesUsed: number } | null = null;
      const ocrText = await recognizeCanvasesWithOcr(canvases, {
        language: options.ocrLanguage,
        onProgress: options.onProgress,
        onMeta: (m) => {
          ocrMeta = m;
        },
      });
      if (ocrText) {
        // Preserve real digital text if present on mixed PDFs (e.g. typed page 1 + scanned page 2)
        const cleanedDigital = combinedText.replace(SCANNER_NOISE_RE, "").trim();
        const digitalHasCue = BIODATA_CUE_RE.test(cleanedDigital);
        combinedText = !options.forceOcr && digitalHasCue && cleanedDigital.length >= 60
          ? `${cleanedDigital}\n\n${ocrText}`.trim()
          : ocrText;
        usedOcr = true;
        const meta = ocrMeta as { avgConfidence: number; passesUsed: number } | null;
        confidenceNote = meta
          ? `Multi-pass OCR (${meta.avgConfidence}% confidence, ${meta.passesUsed} pass${meta.passesUsed === 1 ? "" : "es"}) — check highlighted fields.`
          : "Extracted via multi-pass OCR on scanned PDF pages — review spelling before saving.";
      }
    }

    options.onProgress?.({
      phase: "extracting_images",
      message: "Filtering & compressing portrait photos...",
      percent: 88,
    });

    const candidates: ExtractedImageCandidate[] = [];
    const fingerprints = new Set<string>();
    if (typeof document !== "undefined") {
      for (const item of rawImages) {
        const canvas = drawPdfImageToCanvas(item.obj, 900);
        if (!canvas) continue;
        const quality = inspectCanvasQuality(canvas);
        if (!quality.isMeaningful) continue;
        if (fingerprints.has(quality.fingerprint)) continue;
        fingerprints.add(quality.fingerprint);

        const cand = await encodeCanvasToJpegCandidate(
          canvas,
          item.idx,
          item.pageNum,
          `PDF Page ${item.pageNum} (${item.obj.width ?? canvas.width}×${item.obj.height ?? canvas.height})`,
          item.obj.width ?? canvas.width,
          item.obj.height ?? canvas.height,
          quality.variance
        );
        if (cand) candidates.push(cand);
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const topCandidates = candidates.slice(0, 8).map((c, idx) => ({
      ...c,
      autoSelected: !usedOcr && idx < 4 && c.autoSelected,
    }));

    return {
      text: combinedText,
      images: topCandidates,
      pageCount: doc.numPages,
      usedOcr,
      confidenceNote,
    };
  } finally {
    await doc.cleanup?.().catch(() => {});
    await loadingTask.destroy?.().catch(() => {});
  }
}
