import { normalizeOcrText } from "./ocr-normalize.ts";
import type { ExtractionProgress, OcrLanguageMode } from "./types.ts";

export interface EnhanceOcrOptions {
  /** Global Otsu binarization (`true` keeps backwards compatibility). */
  binarize?: boolean;
  /** Prefer Bradley integral-image adaptive thresholding for uneven shadows / floral borders. */
  adaptive?: boolean;
  /** Apply mild 3x3 unsharp mask to crisp up thin Devanagari matras, colons & phone digits. */
  sharpen?: boolean;
}

const BIODATA_CUE_TOKEN_RE =
  /\b(name|dob|birth|age|height|weight|gotra|caste|sub[\s-]?caste|community|religion|father|mother|sibling|brother|sister|mobile|phone|contact|education|qualification|occupation|profession|income|salary|package|address|complexion|manglik|rashi|nakshatra|marital|native|hobbies|नाम|जन्म|गोत्र|पिता|माता|मोबाइल|शिक्षा|व्यवसाय)\b/gi;

// Precomputed 256-entry gamma 1.1 lookup table (identical output to Math.pow(v/255, 1.1)*255, ~10x faster)
const GAMMA_LUT = Uint8Array.from({ length: 256 }, (_, v) => Math.round(Math.pow(v / 255, 1.1) * 255));

const PHONE_RE = /(?:\+?91[\s-]?)?[6-9]\d{9}\b/;
const DOB_ORDINAL = String.raw`(?:st|nd|rd|th|t[hln]|ᵗʰ|ˢᵗ|ⁿᵈ|ʳᵈ|["'“”’\`°*™^]+)?`;
const DOB_RE = new RegExp(
  String.raw`\b\d{1,2}[/\-.]\d{1,2}[/\-.](?:19|20)\d{2}\b|\b\d{1,2}\s*${DOB_ORDINAL}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*,?\s+(?:19|20)\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}\s*${DOB_ORDINAL},?\s+(?:19|20)\d{2}\b`,
  "i"
);
const DATE_HITS_RE = new RegExp(DOB_RE.source, "gi");

/**
 * Scores an OCR output specifically for Indian marriage biodata extraction quality,
 * combining Tesseract confidence with actual biodata cue, phone, and date hits.
 */
export function scoreOcrRead(text: string, confidence: number): number {
  const cleaned = normalizeOcrText(text);
  const alnum = (cleaned.match(/[A-Za-z0-9\u0900-\u097F]/g) ?? []).length;
  const cueMatches = new Set((cleaned.match(BIODATA_CUE_TOKEN_RE) ?? []).map((t) => t.toLowerCase()));
  const phoneHits = (cleaned.match(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g) ?? []).length;
  const dateHits = (cleaned.match(DATE_HITS_RE) ?? []).length;
  const linePairHits = cleaned
    .split("\n")
    .filter((l) => /^[A-Za-z\u0900-\u097F][A-Za-z0-9\u0900-\u097F\s./()&'-]{1,28}[:\t]/.test(l)).length;

  const lengthBonus = Math.min(28, alnum / 25);
  return (
    Math.min(100, Math.max(0, confidence)) * 0.58 +
    cueMatches.size * 5.2 +
    Math.min(3, phoneHits) * 6.5 +
    Math.min(2, dateHits) * 6 +
    Math.min(16, linePairHits) * 1.4 +
    lengthBonus
  );
}

/**
 * Pure-pixel image preprocessing for OCR (works identically on Safari/WebKit and older Chrome
 * where `ctx.filter` is ignored).
 * - Measures center-region illumination so dark decorative wedding borders never invert cream text cards
 * - Stretches contrast across percentiles and sharpens thin glyphs via 3x3 unsharp mask
 * - Supports both Bradley integral-image local adaptive thresholding (`adaptive: true`) and global Otsu (`binarize: true`)
 */
export function enhanceOcrImageData(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: EnhanceOcrOptions = {}
): Uint8ClampedArray {
  const count = width * height;
  if (count === 0) return rgba;

  const gray = new Uint8Array(count);
  const hist = new Uint32Array(256);

  // Use the inner 64% region on full-sized cards so thick maroon/navy wedding borders don't trigger false invert
  const useCenter = width >= 20 && height >= 20;
  const cx0 = useCenter ? Math.floor(width * 0.18) : 0;
  const cx1 = useCenter ? Math.ceil(width * 0.82) : width;
  const cy0 = useCenter ? Math.floor(height * 0.12) : 0;
  const cy1 = useCenter ? Math.ceil(height * 0.88) : height;
  let sampleCount = 0;
  let sampleSum = 0;

  for (let y = 0; y < height; y++) {
    const inY = y >= cy0 && y < cy1;
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const i = rowOff + x;
      const p = i * 4;
      const r = rgba[p]!;
      const g = rgba[p + 1]!;
      const b = rgba[p + 2]!;
      const lum = Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b));
      gray[i] = lum;
      if (inY && x >= cx0 && x < cx1) {
        hist[lum] = (hist[lum] ?? 0) + 1;
        sampleSum += lum;
        sampleCount++;
      }
    }
  }

  if (sampleCount === 0) sampleCount = count;
  const meanLum = sampleSum / sampleCount;
  const invert = meanLum < 105;

  // Percentile auto-levels over the reading area (ignores faded pastel watermarks and bright specks)
  const lowTarget = Math.max(1, Math.floor(sampleCount * 0.02));
  const highDrop = Math.max(1, Math.floor(sampleCount * 0.04));
  let acc = 0;
  let pLow = 0;
  let pHigh = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v]!;
    if (acc >= lowTarget) {
      pLow = v;
      break;
    }
  }
  acc = 0;
  for (let v = 255; v >= 0; v--) {
    acc += hist[v]!;
    if (acc >= highDrop) {
      pHigh = v;
      break;
    }
  }
  const span = Math.max(24, pHigh - pLow);

  const stretched = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    let v = ((gray[i]! - pLow) * 255) / span;
    v = v < 0 ? 0 : v > 255 ? 255 : v;
    if (invert) v = 255 - v;
    stretched[i] = GAMMA_LUT[v | 0]!;
  }

  // Optional 3x3 unsharp mask (fast integer pass, boosts thin punctuation & matras)
  let working = stretched;
  if (options.sharpen && width >= 3 && height >= 3) {
    const sharp = new Uint8Array(count);
    sharp.set(stretched);
    for (let y = 1; y < height - 1; y++) {
      const rOff = y * width;
      for (let x = 1; x < width - 1; x++) {
        const i = rOff + x;
        const center = stretched[i]!;
        const blur =
          (stretched[i - 1]! + stretched[i + 1]! + stretched[i - width]! + stretched[i + width]! + center * 4) >> 3;
        const outV = center + ((center - blur) * 3 >> 1);
        sharp[i] = outV < 0 ? 0 : outV > 255 ? 255 : outV;
      }
    }
    working = sharp;
  }

  const out = new Uint8ClampedArray(rgba.length);

  if (options.adaptive && width >= 16 && height >= 16) {
    // Bradley integral-image adaptive thresholding: defeats shadows, paper folds & floral gradients
    const iw = width + 1;
    const integral = new Uint32Array(iw * (height + 1));
    for (let y = 0; y < height; y++) {
      let rowSum = 0;
      const srcOff = y * width;
      const dstOff = (y + 1) * iw;
      const prevOff = y * iw;
      for (let x = 0; x < width; x++) {
        rowSum += working[srcOff + x]!;
        integral[dstOff + x + 1] = integral[prevOff + x + 1]! + rowSum;
      }
    }

    const radius = Math.max(12, Math.min(32, Math.floor(Math.min(width, height) / 36)));
    const factor = 0.86; // pixel must be >=14% darker than local neighborhood average to be ink

    for (let y = 0; y < height; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(height - 1, y + radius);
      const rowOff = y * width;
      for (let x = 0; x < width; x++) {
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(width - 1, x + radius);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum =
          integral[(y1 + 1) * iw + (x1 + 1)]! -
          integral[y0 * iw + (x1 + 1)]! -
          integral[(y1 + 1) * iw + x0]! +
          integral[y0 * iw + x0]!;
        const i = rowOff + x;
        const p = i * 4;
        const px = working[i]!;
        const isInk = px * area < sum * factor && px < 225;
        const val = isInk ? 0 : 255;
        out[p] = val;
        out[p + 1] = val;
        out[p + 2] = val;
        out[p + 3] = 255;
      }
    }
    return out;
  }

  let threshold = 165;
  if (options.binarize) {
    const sHist = new Uint32Array(256);
    let total = 0;
    for (let i = 0; i < count; i++) {
      const val = working[i]!;
      sHist[val] = (sHist[val] ?? 0) + 1;
      total += val;
    }
    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    let bestT = 160;
    for (let t = 0; t < 256; t++) {
      wB += sHist[t]!;
      if (wB === 0) continue;
      const wF = count - wB;
      if (wF === 0) break;
      sumB += t * sHist[t]!;
      const mB = sumB / wB;
      const mF = (total - sumB) / wF;
      const varBetween = wB * wF * (mB - mF) * (mB - mF);
      if (varBetween > maxVar) {
        maxVar = varBetween;
        bestT = t;
      }
    }
    threshold = Math.max(95, Math.min(205, bestT));
  }

  for (let i = 0, p = 0; i < count; i++, p += 4) {
    const val = options.binarize ? (working[i]! < threshold ? 0 : 255) : working[i]!;
    out[p] = val;
    out[p + 1] = val;
    out[p + 2] = val;
    out[p + 3] = 255;
  }
  return out;
}

/**
 * Finds the tight bounding box around non-white page content so scanned-image PDFs with huge
 * empty A4 margins dedicate 100% of OCR pixel resolution to the actual biodata text.
 */
function cropWhiteMargins(source: HTMLCanvasElement): HTMLCanvasElement {
  if (source.width < 200 || source.height < 200) return source;
  const maxProbe = 220;
  const probeScale = Math.min(1, maxProbe / Math.max(source.width, source.height));
  const pw = Math.max(1, Math.round(source.width * probeScale));
  const ph = Math.max(1, Math.round(source.height * probeScale));
  const probe = document.createElement("canvas");
  probe.width = pw;
  probe.height = ph;
  const pCtx = probe.getContext("2d");
  if (!pCtx) return source;
  pCtx.fillStyle = "#ffffff";
  pCtx.fillRect(0, 0, pw, ph);
  pCtx.drawImage(source, 0, 0, pw, ph);

  let data: Uint8ClampedArray;
  try {
    data = pCtx.getImageData(0, 0, pw, ph).data;
  } catch {
    return source;
  }

  let minX = pw;
  let minY = ph;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const p = (y * pw + x) * 4;
      if (data[p]! < 238 || data[p + 1]! < 238 || data[p + 2]! < 238) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return source;

  const cropRatio = ((maxX - minX) * (maxY - minY)) / (pw * ph);
  // Only crop when white margins actually waste >= 18% of the page area
  if (cropRatio > 0.82 || cropRatio < 0.05) return source;

  const padSrc = Math.round(Math.max(source.width, source.height) * 0.015);
  const sx = Math.max(0, Math.floor(minX / probeScale) - padSrc);
  const sy = Math.max(0, Math.floor(minY / probeScale) - padSrc);
  const ex = Math.min(source.width, Math.ceil((maxX + 1) / probeScale) + padSrc);
  const ey = Math.min(source.height, Math.ceil((maxY + 1) / probeScale) + padSrc);
  const cw = ex - sx;
  const ch = ey - sy;
  if (cw < 100 || ch < 100) return source;

  const trimmed = document.createElement("canvas");
  trimmed.width = cw;
  trimmed.height = ch;
  const tCtx = trimmed.getContext("2d");
  if (!tCtx) return source;
  tCtx.drawImage(source, sx, sy, cw, ch, 0, 0, cw, ch);
  return trimmed;
}

function rotateCanvas(source: HTMLCanvasElement, degrees: 90 | 180 | 270): HTMLCanvasElement {
  const out = document.createElement("canvas");
  if (degrees === 180) {
    out.width = source.width;
    out.height = source.height;
  } else {
    out.width = source.height;
    out.height = source.width;
  }
  const ctx = out.getContext("2d");
  if (!ctx) return source;
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return out;
}

/**
 * Prepares an upscaled, margin-cropped, white-padded, contrast-stretched canvas snapshot
 * (with optional sharpening, Bradley adaptive thresholding, or global Otsu binarization)
 * to maximize Tesseract OCR accuracy on WhatsApp biodata cards and scanned PDFs.
 */
export function prepareCanvasForOcr(
  rawSource: HTMLCanvasElement,
  options: EnhanceOcrOptions & { padPx?: number; targetLongSide?: number; skipCrop?: boolean } = {}
): HTMLCanvasElement {
  const source = options.skipCrop ? rawSource : cropWhiteMargins(rawSource);
  const maxSrc = Math.max(source.width, source.height);
  const target = options.targetLongSide ?? 2100;
  let scale = maxSrc < target ? Math.min(3.2, target / Math.max(1, maxSrc)) : Math.min(1, target / maxSrc);

  // Guard against OOM on very tall stitched screenshots
  const MAX_PIXELS = 6_500_000;
  if (source.width * scale * source.height * scale > MAX_PIXELS) {
    scale = Math.sqrt(MAX_PIXELS / Math.max(1, source.width * source.height));
  }

  const drawW = Math.max(1, Math.round(source.width * scale));
  const drawH = Math.max(1, Math.round(source.height * scale));
  const pad = options.padPx ?? 24;

  const out = document.createElement("canvas");
  out.width = drawW + pad * 2;
  out.height = drawH + pad * 2;
  const ctx = out.getContext("2d");
  if (!ctx) return source;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, pad, pad, drawW, drawH);

  try {
    const imgData = ctx.getImageData(pad, pad, drawW, drawH);
    const enhanced = enhanceOcrImageData(imgData.data, drawW, drawH, {
      binarize: options.binarize,
      adaptive: options.adaptive,
      sharpen: options.sharpen,
    });
    imgData.data.set(enhanced);
    ctx.putImageData(imgData, pad, pad);
  } catch {
    // Tainted canvas or very low-memory fallback: keep raw resized white-backed canvas
  }
  return out;
}

type TesseractWorker = Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>>;

let warmWorker: TesseractWorker | null = null;
let warmWorkerLang = "";
let warmIdleTimer: ReturnType<typeof setTimeout> | null = null;
let ocrQueue: Promise<unknown> = Promise.resolve();
const WARM_WORKER_IDLE_MS = 90_000;

async function disposeWarmWorker() {
  if (warmIdleTimer) {
    clearTimeout(warmIdleTimer);
    warmIdleTimer = null;
  }
  const w = warmWorker;
  warmWorker = null;
  warmWorkerLang = "";
  if (w) {
    await w.terminate().catch(() => {});
  }
}

function scheduleWarmWorkerIdleDispose() {
  if (warmIdleTimer) clearTimeout(warmIdleTimer);
  warmIdleTimer = setTimeout(() => {
    void disposeWarmWorker();
  }, WARM_WORKER_IDLE_MS);
}

/**
 * Runs self-hosted Tesseract.js OCR (`eng` or `eng+hin`) lazily inside the browser
 * with `workerBlobURL: false` under `/ocr/*` so no external CDN or CSP violations occur.
 * Reuses one warm worker across rapid office uploads (idle-terminated after 90s).
 *
 * Adaptive multi-pass biodata-scored engine:
 *  - Pass 1: Enhanced grayscale + unsharp mask (`PSM 4`, 2050px — fast & accurate on crisp scans)
 *  - Pass 2: Bradley local adaptive threshold (`PSM 6`, 2250px) — beats shadows & floral borders
 *  - Pass 3: Otsu global threshold (`PSM 3`, 2250px) — beats 2-column / photo-beside-text cards
 *  - Orientation fallback (90° / 270° / 180°) when a scanned photo is uploaded sideways/upside-down
 */
export async function recognizeCanvasesWithOcr(
  canvases: HTMLCanvasElement[],
  options: {
    language?: OcrLanguageMode;
    onProgress?: (p: ExtractionProgress) => void;
    onMeta?: (meta: { avgConfidence: number; passesUsed: number }) => void;
  } = {}
): Promise<string> {
  if (canvases.length === 0) return "";
  const task = ocrQueue.then(() => runRecognizeInternal(canvases, options));
  ocrQueue = task.catch(() => {});
  return task;
}

async function runRecognizeInternal(
  canvases: HTMLCanvasElement[],
  options: {
    language?: OcrLanguageMode;
    onProgress?: (p: ExtractionProgress) => void;
    onMeta?: (meta: { avgConfidence: number; passesUsed: number }) => void;
  }
): Promise<string> {
  const langKey = options.language === "eng+hin" ? "eng+hin" : "eng";
  const lang = langKey === "eng+hin" ? ["eng", "hin"] : ["eng"];
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const { createWorker, PSM } = await import("tesseract.js");
  if (warmIdleTimer) {
    clearTimeout(warmIdleTimer);
    warmIdleTimer = null;
  }

  let worker = warmWorker && warmWorkerLang === langKey ? warmWorker : null;
  if (!worker) {
    await disposeWarmWorker();
    options.onProgress?.({
      phase: "running_ocr",
      message: `Starting ${langKey === "eng+hin" ? "English + Hindi" : "English"} OCR engine...`,
      percent: 14,
    });
    worker = await createWorker(lang, 1, {
      workerPath: `${origin}/ocr/worker.min.js`,
      corePath: `${origin}/ocr/core`,
      langPath: `${origin}/ocr/lang`,
      workerBlobURL: false,
      gzip: true,
    });
    warmWorker = worker;
    warmWorkerLang = langKey;
  }

  const texts: string[] = [];
  let confSum = 0;
  let totalPasses = 0;
  let workerBroken = false;

  async function runPass(canvas: HTMLCanvasElement, psm: string) {
    await worker!.setParameters({
      preserve_interword_spaces: "1",
      user_defined_dpi: "300",
      tessedit_pageseg_mode: psm as unknown as typeof PSM.AUTO,
    }).catch(() => {});
    const res = await worker!.recognize(canvas);
    const raw = (res?.data?.text ?? "").trim();
    const conf = Number(res?.data?.confidence ?? 0);
    const cleaned = normalizeOcrText(raw);
    const score = scoreOcrRead(raw, conf);
    totalPasses++;
    return { text: cleaned, conf, score };
  }

  try {
    for (let i = 0; i < canvases.length; i++) {
      const pageBase = 20 + (i / canvases.length) * 72;
      options.onProgress?.({
        phase: "running_ocr",
        message: `Reading page ${i + 1} of ${canvases.length} with OCR...`,
        percent: Math.round(pageBase),
      });
      await new Promise((r) => setTimeout(r, 0));

      const rawCanvas = canvases[i]!;
      const pass1Canvas = prepareCanvasForOcr(rawCanvas, { sharpen: true, targetLongSide: 2050 });
      let best = await runPass(pass1Canvas, String(PSM.SINGLE_COLUMN ?? "4"));
      const bestCueCount = new Set((best.text.match(BIODATA_CUE_TOKEN_RE) ?? []).map((s) => s.toLowerCase())).size;
      const hasPhone = PHONE_RE.test(best.text);
      const hasDob = DOB_RE.test(best.text);
      // Only stop after Pass 1 when confidence, cue count, phone, AND DOB are all cleanly read.
      const pass1Strong = best.conf >= 76 && bestCueCount >= 4 && hasPhone && hasDob;

      // Pass 2: Bradley adaptive local thresholding catches shaded scans, creases & floral wedding cards
      if (!pass1Strong) {
        options.onProgress?.({
          phase: "running_ocr",
          message: `Refining page ${i + 1} for sharper text...`,
          percent: Math.round(pageBase + 25 / canvases.length),
        });
        await new Promise((r) => setTimeout(r, 0));
        const adaptiveCanvas = prepareCanvasForOcr(rawCanvas, {
          adaptive: true,
          sharpen: true,
          targetLongSide: 2250,
        });
        const pass2 = await runPass(adaptiveCanvas, String(PSM.SINGLE_BLOCK ?? "6"));
        if (pass2.score > best.score) best = pass2;
      }

      const midCueCount = new Set((best.text.match(BIODATA_CUE_TOKEN_RE) ?? []).map((s) => s.toLowerCase())).size;

      // Pass 3: Otsu global + Auto layout handles 2-column / photo-beside-text magazine biodatas
      if (best.conf < 65 || midCueCount < 4) {
        options.onProgress?.({
          phase: "running_ocr",
          message: `Trying multi-column layout read on page ${i + 1}...`,
          percent: Math.round(pageBase + 45 / canvases.length),
        });
        await new Promise((r) => setTimeout(r, 0));
        const otsuCanvas = prepareCanvasForOcr(rawCanvas, { binarize: true, targetLongSide: 2250 });
        const pass3 = await runPass(otsuCanvas, String(PSM.AUTO ?? "3"));
        if (pass3.score > best.score) best = pass3;
      }

      // Orientation fallback when a mobile scan/photo was saved sideways or upside down
      const bestAlnum = (best.text.match(/[A-Za-z0-9\u0900-\u097F]/g) ?? []).length;
      if (best.conf < 46 && bestAlnum < 70) {
        for (const deg of [90, 270, 180] as const) {
          options.onProgress?.({
            phase: "running_ocr",
            message: `Checking ${deg}° rotation on page ${i + 1}...`,
            percent: Math.round(pageBase + 58 / canvases.length),
          });
          const rotCanvas = prepareCanvasForOcr(rotateCanvas(rawCanvas, deg), {
            adaptive: true,
            targetLongSide: 1900,
          });
          const rotRes = await runPass(rotCanvas, String(PSM.AUTO ?? "3"));
          if (rotRes.score > best.score + 8) {
            best = rotRes;
            if (best.conf >= 65) break;
          }
        }
      }

      confSum += best.conf;
      if (best.text) texts.push(best.text);
    }
  } catch (err) {
    workerBroken = true;
    throw err;
  } finally {
    if (workerBroken) {
      await disposeWarmWorker();
    } else {
      scheduleWarmWorkerIdleDispose();
    }
  }

  options.onMeta?.({
    avgConfidence: canvases.length ? Math.round(confSum / canvases.length) : 0,
    passesUsed: totalPasses,
  });

  return texts.join("\n").trim();
}
