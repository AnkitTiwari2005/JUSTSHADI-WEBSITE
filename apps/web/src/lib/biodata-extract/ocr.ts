import { asciiDigits, latinMonths } from "../biodata-hindi.ts";
import { hasSidewaysText, headlineShare, prepareDocument, textBlobs, unreadShare, rotate, toInkGray, type Gray } from "./image-prep.ts";
import { textFromWords, type Word } from "./layout.ts";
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
  /\b(name|dob|birth|age|height|weight|gotra|caste|sub[\s-]?caste|community|religion|father|mother|sibling|brother|sister|mobile|phone|contact|education|qualification|occupation|profession|income|salary|package|address|complexion|manglik|rashi|nakshatra|marital|native|hobbies)\b|नाम|जन्म|गोत्र|गौत्र|पिता|माता|मोबाइल|शिक्षा|व्यवसाय|पेशा|जाति|लम्बाई|पता/gi;

// Precomputed 256-entry gamma 1.1 lookup table (identical output to Math.pow(v/255, 1.1)*255, ~10x faster)
const GAMMA_LUT = Uint8Array.from({ length: 256 }, (_, v) => Math.round(Math.pow(v / 255, 1.1) * 255));

const PHONE_RE = /(?:\+?91[\s-]?)?[6-9]\d{9}\b/;
const DOB_ORDINAL = String.raw`(?:st|nd|rd|th|t[hln]|ᵗʰ|ˢᵗ|ⁿᵈ|ʳᵈ|["'“”’\`°*™^]+)?`;
const DOB_RE = new RegExp(
  String.raw`\b\d{1,2}[/\-.]\d{1,2}[/\-.](?:19|20)\d{2}\b|\b\d{1,2}\s*${DOB_ORDINAL}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*,?\s+(?:19|20)\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}\s*${DOB_ORDINAL},?\s+(?:19|20)\d{2}\b`,
  "i"
);
const DATE_HITS_RE = new RegExp(DOB_RE.source, "gi");

/** Hindi digits and month names, so a Hindi date of birth counts as one. */
const hasDob = (text: string) => DOB_RE.test(latinMonths(asciiDigits(text)));

/**
 * Scores an OCR output specifically for Indian marriage biodata extraction quality,
 * combining Tesseract confidence with actual biodata cue, phone, and date hits.
 */
export function scoreOcrRead(text: string, confidence: number): number {
  const cleaned = normalizeOcrText(text);
  const alnum = (cleaned.match(/[A-Za-z0-9\u0900-\u097F]/g) ?? []).length;
  const cueMatches = new Set((cleaned.match(BIODATA_CUE_TOKEN_RE) ?? []).map((t) => t.toLowerCase()));
  const phoneHits = (cleaned.match(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g) ?? []).length;
  const dateHits = (latinMonths(asciiDigits(cleaned)).match(DATE_HITS_RE) ?? []).length;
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

/** White margin round the page handed to the reader. */
const SHEET_PAD = 30;

function canvasFromGray(page: Gray, longSide: number): HTMLCanvasElement {
  const full = document.createElement("canvas");
  full.width = page.width;
  full.height = page.height;
  const rgba = new Uint8ClampedArray(page.width * page.height * 4);
  for (let i = 0, p = 0; i < page.data.length; i++, p += 4) {
    rgba[p] = rgba[p + 1] = rgba[p + 2] = page.data[i]!;
    rgba[p + 3] = 255;
  }
  full.getContext("2d")!.putImageData(new ImageData(rgba, page.width, page.height), 0, 0);

  const scale = Math.min(3, longSide / Math.max(page.width, page.height));
  const pad = SHEET_PAD;
  const out = document.createElement("canvas");
  out.width = Math.round(page.width * scale) + pad * 2;
  out.height = Math.round(page.height * scale) + pad * 2;
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(full, pad, pad, out.width - pad * 2, out.height - pad * 2);
  return out;
}

/** Fast blank-page check before OCR so white/uniform pages never burn worker cycles. */
export function isCanvasMostlyBlank(canvas: HTMLCanvasElement): boolean {
  if (canvas.width < 24 || canvas.height < 24) return true;
  const thumb = document.createElement("canvas");
  thumb.width = 24;
  thumb.height = 24;
  const ctx = thumb.getContext("2d");
  if (!ctx) return false;
  ctx.drawImage(canvas, 0, 0, 24, 24);
  try {
    const { data } = ctx.getImageData(0, 0, 24, 24);
    let nonUniform = 0;
    const base = ((data[0]! + data[1]! + data[2]!) / 3) | 0;
    for (let i = 0; i < data.length; i += 4) {
      const lum = (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
      if (Math.abs(lum - base) > 22) nonUniform++;
    }
    return nonUniform < 8;
  } catch {
    return false;
  }
}

/**
 * Merges missed high-value fields (phone numbers / DOB) recovered by alternate preprocessing passes
 * into the highest-scoring primary OCR transcript without polluting clean body layout.
 */
export function mergeBiodataOcrReads(primary: string, backups: string[]): string {
  const base = primary.trim();
  if (!base || backups.length === 0) return base;
  const extraLines: string[] = [];
  const normBase = asciiDigits(base);
  let needPhone = !PHONE_RE.test(normBase);
  let needDob = !hasDob(normBase);

  if (!needPhone && !needDob) return base;

  for (const candidate of backups) {
    if (!candidate.trim()) continue;
    for (const rawLine of candidate.split("\n")) {
      const line = rawLine.trim();
      if (!line) continue;
      const lineAscii = asciiDigits(line);
      if (needPhone && PHONE_RE.test(lineAscii)) {
        extraLines.push(/\b(?:mob|phone|contact|whatsapp|tel)/i.test(line) ? line : `Mobile: ${line.match(PHONE_RE)![0]}`);
        needPhone = false;
      }
      if (needDob && hasDob(lineAscii)) {
        extraLines.push(/\b(?:dob|birth|जन्म)/i.test(line) ? line : `DOB: ${lineAscii}`);
        needDob = false;
      }
      if (!needPhone && !needDob) break;
    }
    if (!needPhone && !needDob) break;
  }

  return extraLines.length > 0 ? `${base}\n${extraLines.join("\n")}` : base;
}

/** Cleans up one already-cropped page image: sheet cut out, color-ink enhanced, lighting flattened, upright, form lines removed. */
function prepareCleanPage(source: HTMLCanvasElement) {
  const limit = Math.min(1, 2600 / Math.max(source.width, source.height));
  let input = source;
  if (limit < 1) {
    input = document.createElement("canvas");
    input.width = Math.round(source.width * limit);
    input.height = Math.round(source.height * limit);
    const ctx = input.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, input.width, input.height);
  }
  const ctx = input.getContext("2d");
  if (!ctx) return null;
  const pixels = ctx.getImageData(0, 0, input.width, input.height);
  return prepareDocument(toInkGray(pixels.data, input.width, input.height));
}

interface Read {
  text: string;
  conf: number;
  score: number;
  /** Where each word was found, for noticing writing that was left out. */
  words?: Word[];
}

const cueCount = (text: string) => new Set((text.match(BIODATA_CUE_TOKEN_RE) ?? []).map((s) => s.toLowerCase())).size;

/** Share of a page's text width joined by a head line: 10 or less for English, 16-25 for bilingual, 75+ for Hindi. */
const DEVANAGARI_SHARE = 13;
/** Text-sized ink left out of a reading, in percent, that calls for reading the page another way. */
const UNREAD_SHARE = 8;

/** A read the reader itself is sure of, with enough biodata labels to show it is the right text. */
const isConfident = (read: Read) => read.conf >= 75 && cueCount(read.text) >= 4;

const letterCount = (text: string) => text.match(/[A-Za-z0-9\u0900-\u097F]/g)?.length ?? 0;

/** Anything that could be a biodata: a label, or a few dozen characters the reader half believes. */
const hasAnyText = (read: Read) => cueCount(read.text) > 0 || (read.conf >= 40 && letterCount(read.text) >= 30);

/** The two facts most often lost to a poor photo. Any reading may supply them; they are merged at the end. */
const hasKeyFacts = (reads: Read[]) =>
  reads.some((r) => PHONE_RE.test(asciiDigits(r.text))) && reads.some((r) => hasDob(r.text));

const isSuspiciousHindiFallback = (read: Read): boolean => {
  const txt = read.text;
  if (!txt) return true;
  if (read.conf < 66 || cueCount(txt) < 3) return true;
  const weirdPunct = (txt.match(/[|¦~^_`\\{}\[\]<>©®¢§¥]/g) ?? []).length;
  return weirdPunct / Math.max(1, txt.length) > 0.06;
};

type TesseractWorker = Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>>;
type EngineLanguage = "eng" | "eng+hin";

/** One reading engine (its own background worker). Pages queue for whichever lane is free. */
interface Lane {
  worker: Promise<TesseractWorker> | null;
  language: EngineLanguage;
  busy: boolean;
  idle: ReturnType<typeof setTimeout> | null;
}

const WARM_WORKER_IDLE_MS = 120_000;
const lanes: Lane[] = [];
const waiting: Array<(lane: Lane) => void> = [];

/** Two engines on a computer with the cores and memory for them, so a batch of files is read side by side. */
export function ocrLaneCount(nav: { hardwareConcurrency?: number; deviceMemory?: number } | undefined): number {
  return (nav?.hardwareConcurrency ?? 1) >= 4 && (nav?.deviceMemory ?? 4) >= 4 ? 2 : 1;
}

function claim(lane: Lane): Lane {
  lane.busy = true;
  if (lane.idle) clearTimeout(lane.idle);
  lane.idle = null;
  return lane;
}

function acquireLane(): Promise<Lane> {
  // A warm engine first; a second one is only started when the first is busy.
  const free = lanes.find((l) => !l.busy && l.worker) ?? lanes.find((l) => !l.busy);
  if (free) return Promise.resolve(claim(free));
  if (lanes.length < ocrLaneCount(typeof navigator === "undefined" ? undefined : navigator)) {
    const lane: Lane = { worker: null, language: "eng", busy: false, idle: null };
    lanes.push(lane);
    return Promise.resolve(claim(lane));
  }
  return new Promise((resolve) => waiting.push(resolve));
}

async function disposeLane(lane: Lane) {
  const pending = lane.worker;
  lane.worker = null;
  if (pending) await pending.then((w) => w.terminate()).catch(() => {});
}

function releaseLane(lane: Lane) {
  const next = waiting.shift();
  if (next) {
    next(lane);
    return;
  }
  lane.busy = false;
  lane.idle = setTimeout(() => void disposeLane(lane), WARM_WORKER_IDLE_MS);
}

function startEngine(lane: Lane, language: EngineLanguage): Promise<TesseractWorker> {
  if (lane.worker) return lane.worker;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  lane.language = language;
  const pending = (async () => {
    const { createWorker } = await import("tesseract.js");
    return createWorker(language.split("+"), 1, {
      workerPath: `${origin}/ocr/worker.min.js`,
      corePath: `${origin}/ocr/core`,
      langPath: `${origin}/ocr/lang`,
      workerBlobURL: false,
      gzip: true,
    });
  })();
  lane.worker = pending;
  // A failed start (offline, blocked file) must not be remembered: the next upload tries again.
  pending.catch(() => {
    if (lane.worker === pending) lane.worker = null;
  });
  return pending;
}

/** Starts the local reading engine in idle time, so that the first scan dropped in is read at once. */
export function prewarmBiodataOcrWorker(language: EngineLanguage = "eng"): void {
  if (typeof window === "undefined" || lanes.some((l) => l.worker || l.busy)) return;
  void acquireLane().then(async (lane) => {
    await startEngine(lane, language).catch(() => {});
    releaseLane(lane);
  });
}

type RecognizeOptions = {
  language?: OcrLanguageMode;
  onProgress?: (p: ExtractionProgress) => void;
  onMeta?: (meta: { avgConfidence: number; passesUsed: number; language: EngineLanguage }) => void;
};

interface PageRead {
  text: string;
  conf: number;
  passes: number;
  language: EngineLanguage;
}

/**
 * Reads pages with self-hosted Tesseract.js inside the browser (`/ocr/*`, no external address).
 *
 * Each page is cleaned up once (image-prep.ts), its script is judged from the picture, and it is read once. Only a
 * weak read, or a missing phone number or birth date, is followed by another look with a different clean-up.
 */
export async function recognizeCanvasesWithOcr(
  canvases: HTMLCanvasElement[],
  options: RecognizeOptions = {}
): Promise<string> {
  if (canvases.length === 0) return "";
  let finished = 0;
  const report = (message: string, step: number) =>
    options.onProgress?.({
      phase: "running_ocr",
      message,
      percent: Math.round(20 + (Math.min(canvases.length, finished + step) / canvases.length) * 72),
    });

  const pages = await Promise.all(
    canvases.map(async (canvas, i) => {
      if (isCanvasMostlyBlank(canvas)) return null;
      const lane = await acquireLane();
      try {
        const label = canvases.length > 1 ? ` page ${i + 1} of ${canvases.length}` : " the page";
        return await readPage(lane, canvas, options.language, (what, step) => report(`${what}${label}...`, step));
      } catch (err) {
        await disposeLane(lane);
        throw err;
      } finally {
        finished++;
        releaseLane(lane);
      }
    })
  );

  const read = pages.filter((p): p is PageRead => p !== null);
  options.onMeta?.({
    avgConfidence: read.length ? Math.round(read.reduce((sum, p) => sum + p.conf, 0) / read.length) : 0,
    passesUsed: read.reduce((sum, p) => sum + p.passes, 0),
    language: read.some((p) => p.language === "eng+hin") ? "eng+hin" : "eng",
  });
  return read
    .map((p) => p.text)
    .filter(Boolean)
    .join("\n")
    .trim();
}

async function readPage(
  lane: Lane,
  rawCanvas: HTMLCanvasElement,
  wanted: OcrLanguageMode | undefined,
  say: (what: string, step: number) => void
): Promise<PageRead> {
  const auto = !wanted || wanted === "auto";
  say("Cleaning up", 0);
  // Let the message paint before the pixel work.
  await new Promise((r) => setTimeout(r, 0));

  const cropCanvas = cropWhiteMargins(rawCanvas);
  const clean = prepareCleanPage(cropCanvas);
  // Pick the language from the page itself, so a Hindi biodata is not read several times in English first.
  const blobs = clean ? textBlobs(clean.page) : [];
  let language: EngineLanguage = auto
    ? clean && headlineShare(blobs) >= DEVANAGARI_SHARE
      ? "eng+hin"
      : "eng"
    : wanted === "eng+hin"
      ? "eng+hin"
      : "eng";

  const { PSM } = await import("tesseract.js");
  const engine = await startEngine(lane, language);
  const switchTo = async (next: EngineLanguage) => {
    language = next;
    if (lane.language === next) return;
    await engine.reinitialize(next, 1);
    lane.language = next;
  };
  await switchTo(language);

  const reads: Read[] = [];
  let best: Read = { text: "", conf: 0, score: -1 };
  const pass = async (canvas: HTMLCanvasElement, psm: string): Promise<Read> => {
    await engine
      .setParameters({
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
        tessedit_pageseg_mode: psm as unknown as typeof PSM.AUTO,
        // Polarity is already dark-on-light after the clean-up; trying each weak word inverted only costs time.
        tessedit_do_invert: "0",
      })
      .catch(() => {});
    const res = await engine.recognize(canvas, {}, { text: true, blocks: true });
    const words: Word[] = (res?.data?.blocks ?? []).flatMap((block) =>
      block.paragraphs.flatMap((p) =>
        p.lines.flatMap((l) => l.words.map((w) => ({ text: w.text, confidence: w.confidence, ...w.bbox })))
      )
    );
    const raw = (words.length ? textFromWords(words) : (res?.data?.text ?? "")).trim();
    const conf = Number(res?.data?.confidence ?? 0);
    const read = { text: normalizeOcrText(raw), conf, score: scoreOcrRead(raw, conf), words };
    reads.push(read);
    if (read.score > best.score) best = read;
    return read;
  };
  const column = String(PSM.SINGLE_COLUMN ?? "4");
  const cleanSheet = clean ? canvasFromGray(clean.page, 2400) : null;

  say("Reading", 0.2);
  if (clean && cleanSheet) {
    const first = await pass(cleanSheet, column);
    // Confident, yet a good part of the writing is not in the result: read it again as one block.
    let skipped = 0;
    if (first.words!.length >= 8) {
      const s = clean.page.width / (cleanSheet.width - SHEET_PAD * 2);
      const at = (v: number) => (v - SHEET_PAD) * s;
      skipped = unreadShare(blobs, first.words!.map((w) => ({ x0: at(w.x0), y0: at(w.y0), x1: at(w.x1), y1: at(w.y1) })));
      if (skipped >= UNREAD_SHARE) {
        say("Reading the missed parts of", 0.4);
        await pass(cleanSheet, String(PSM.SINGLE_BLOCK ?? "6"));
      }
    }
    // A page lying on its side can be turned either way; a weak read usually means it is upside down.
    if ((clean.sideways && !isConfident(first)) || first.conf < 55) {
      say("Checking which way up is", 0.4);
      await pass(canvasFromGray(rotate(clean.page, 180), 2400), column);
    }
    // The head line can be missed on a very poor photo: a weak English read is repeated once with Hindi.
    if (auto && language === "eng" && isSuspiciousHindiFallback(best)) {
      say("Checking for Hindi on", 0.5);
      await switchTo("eng+hin");
      await pass(cleanSheet, column);
      if (best.conf < 55) {
        await pass(canvasFromGray(rotate(clean.page, 180), 2400), column);
      }
    }
  }

  // A portrait or an ornament page has no words to find: further readings would only cost time, unless 90° reveals horizontal text.
  const nothingHere = reads.length > 0 && reads.every((r) => !hasAnyText(r));
  const needsSidewaysRescue = Boolean(nothingHere && clean && hasSidewaysText(clean.page, blobs));

  // Each further reading is a different clean-up of the same page, made only while something is still missing.
  if (!nothingHere && !(reads.length > 0 && isConfident(best) && hasKeyFacts(reads))) {
    say("Looking again at", 0.65);
    await pass(prepareCanvasForOcr(cropCanvas, { sharpen: true, skipCrop: true, targetLongSide: 2400 }), column);
    // A confident page that simply has no phone number or birth date is finished after that second look.
    if (!isConfident(best)) {
      say("Lifting faint text on", 0.8);
      await pass(
        prepareCanvasForOcr(cropCanvas, { adaptive: true, sharpen: true, skipCrop: true, targetLongSide: 2400 }),
        String(PSM.SINGLE_BLOCK ?? "6")
      );
      if (!isConfident(best) && !hasKeyFacts(reads) && cleanSheet) await pass(cleanSheet, String(PSM.AUTO ?? "3"));
    }
  }

  // Last resort for a sideways camera photo that the clean-up could not judge (including unflagged 90°/270° scans).
  if ((needsSidewaysRescue || !nothingHere) && best.conf < 46 && letterCount(best.text) < 70) {
    for (const deg of [90, 270] as const) {
      say(`Turning ${deg}°`, 0.94);
      const turned = prepareCanvasForOcr(rotateCanvas(cropCanvas, deg), {
        adaptive: true,
        sharpen: true,
        skipCrop: true,
        targetLongSide: 2100,
      });
      const read = await pass(turned, String(PSM.AUTO ?? "3"));
      if (read.conf >= 65 && cueCount(read.text) >= 4) break;
    }
  }

  const merged = mergeBiodataOcrReads(
    best.text,
    reads.filter((r) => r !== best).map((r) => r.text)
  );
  return { text: merged, conf: best.conf, passes: reads.length, language };
}
