import type { ExtractionProgress, OcrLanguageMode } from "./types.ts";

/**
 * Pure-pixel image preprocessing for OCR (works identically on Safari/WebKit and older Chrome
 * where `ctx.filter` is ignored). Converts to luminance, stretches contrast across the 3rd-97th
 * percentile, auto-inverts dark-background cards, and optionally applies adaptive thresholding.
 */
export function enhanceOcrImageData(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: { binarize?: boolean } = {}
): Uint8ClampedArray {
  const count = width * height;
  if (count === 0) return rgba;

  const gray = new Uint8Array(count);
  const hist = new Uint32Array(256);
  let sum = 0;

  for (let i = 0, p = 0; i < count; i++, p += 4) {
    const lum = Math.min(255, Math.round(0.299 * rgba[p]! + 0.587 * rgba[p + 1]! + 0.114 * rgba[p + 2]!));
    gray[i] = lum;
    hist[lum] = (hist[lum] ?? 0) + 1;
    sum += lum;
  }

  // If the card has a dark background with light text, invert so Tesseract sees dark-on-light text
  const meanLum = sum / count;
  const invert = meanLum < 105;

  // Percentile auto-levels (drops faded pastel floral backgrounds & boosts ink contrast)
  const lowTarget = Math.max(1, Math.floor(count * 0.02));
  const highDrop = Math.max(1, Math.floor(count * 0.04));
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
  let threshold = 165;
  for (let i = 0; i < count; i++) {
    let v = ((gray[i]! - pLow) * 255) / span;
    v = v < 0 ? 0 : v > 255 ? 255 : v;
    if (invert) v = 255 - v;
    // Slight gamma darkening on mid-tones helps thin Devanagari matras & phone digits
    const norm = v / 255;
    stretched[i] = Math.round(Math.pow(norm, 1.12) * 255);
  }

  if (options.binarize) {
    // Otsu global threshold for crisp ink/background separation on noisy or floral scans
    const sHist = new Uint32Array(256);
    let total = 0;
    for (let i = 0; i < count; i++) {
      const val = stretched[i]!;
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

  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0, p = 0; i < count; i++, p += 4) {
    const val = options.binarize ? (stretched[i]! < threshold ? 0 : 255) : stretched[i]!;
    out[p] = val;
    out[p + 1] = val;
    out[p + 2] = val;
    out[p + 3] = 255;
  }
  return out;
}

/**
 * Prepares an upscaled, contrast-stretched canvas snapshot (with optional Otsu binarization)
 * to sharpen scanned Hindi/English biodatas for Tesseract OCR across all browsers.
 */
export function prepareCanvasForOcr(
  source: HTMLCanvasElement,
  options: { binarize?: boolean } = {}
): HTMLCanvasElement {
  const maxSrc = Math.max(source.width, source.height);
  const scale = maxSrc < 1400 ? Math.min(2.6, 2000 / Math.max(1, maxSrc)) : Math.min(1, 2600 / maxSrc);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(source.width * scale));
  out.height = Math.max(1, Math.round(source.height * scale));
  const ctx = out.getContext("2d");
  if (!ctx) return source;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, out.width, out.height);

  try {
    const imgData = ctx.getImageData(0, 0, out.width, out.height);
    const enhanced = enhanceOcrImageData(imgData.data, out.width, out.height, options);
    imgData.data.set(enhanced);
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Tainted canvas or very low-memory fallback: keep raw resized white-backed canvas
  }
  return out;
}

/**
 * Runs self-hosted Tesseract.js OCR (`eng` or `eng+hin`) lazily inside the browser
 * with `workerBlobURL: false` under `/ocr/*` so no external CDN or CSP violations occur.
 * Automatically retries low-confidence pages with Otsu binarization for floral/faded cards.
 */
export async function recognizeCanvasesWithOcr(
  canvases: HTMLCanvasElement[],
  options: {
    language?: OcrLanguageMode;
    onProgress?: (p: ExtractionProgress) => void;
  } = {}
): Promise<string> {
  if (canvases.length === 0) return "";
  const lang = options.language === "eng+hin" ? ["eng", "hin"] : ["eng"];
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  options.onProgress?.({
    phase: "running_ocr",
    message: `Loading ${options.language === "eng+hin" ? "English + Hindi" : "English"} OCR engine...`,
    percent: 10,
  });

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(lang, 1, {
    workerPath: `${origin}/ocr/worker.min.js`,
    corePath: `${origin}/ocr/core`,
    langPath: `${origin}/ocr/lang`,
    workerBlobURL: false,
    gzip: true,
  });

  const texts: string[] = [];
  try {
    // Keep column spacing intact so parser splits `Label     Value` tables cleanly
    await worker.setParameters({
      preserve_interword_spaces: "1",
    }).catch(() => {});

    for (let i = 0; i < canvases.length; i++) {
      options.onProgress?.({
        phase: "running_ocr",
        message: `Running local OCR on page ${i + 1} of ${canvases.length}...`,
        percent: Math.round(20 + ((i + 0.5) / canvases.length) * 75),
      });

      const rawCanvas = canvases[i]!;
      const prepared = prepareCanvasForOcr(rawCanvas);
      let res = await worker.recognize(prepared);
      let bestText = (res?.data?.text ?? "").trim();
      const conf = Number(res?.data?.confidence ?? 0);
      const alnum = (bestText.match(/[A-Za-z0-9\u0900-\u097F]/g) ?? []).length;

      // Retry with Otsu ink/background separation when the first pass is faint, noisy, or patterned
      if (conf < 56 || alnum < 45) {
        options.onProgress?.({
          phase: "running_ocr",
          message: `Sharpening page ${i + 1} for clearer OCR read...`,
          percent: Math.round(20 + ((i + 0.8) / canvases.length) * 75),
        });
        const binarized = prepareCanvasForOcr(rawCanvas, { binarize: true });
        res = await worker.recognize(binarized);
        const retryText = (res?.data?.text ?? "").trim();
        const retryConf = Number(res?.data?.confidence ?? 0);
        const retryAlnum = (retryText.match(/[A-Za-z0-9\u0900-\u097F]/g) ?? []).length;
        if (retryAlnum > alnum * 1.15 || (retryConf > conf + 5 && retryAlnum >= alnum * 0.85)) {
          bestText = retryText;
        }
      }

      if (bestText) texts.push(bestText);
    }
  } finally {
    await worker.terminate();
  }

  return texts.join("\n").trim();
}
