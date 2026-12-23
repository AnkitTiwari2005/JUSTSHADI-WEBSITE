import type { ExtractionProgress, OcrLanguageMode } from "./types.ts";

/**
 * Prepares an upscaled high-contrast canvas snapshot to sharpen scanned Hindi/English text for Tesseract OCR.
 */
export function prepareCanvasForOcr(source: HTMLCanvasElement): HTMLCanvasElement {
  const maxSrc = Math.max(source.width, source.height);
  const scale = maxSrc < 1400 ? Math.min(2.2, 1800 / Math.max(1, maxSrc)) : Math.min(1, 2600 / maxSrc);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(source.width * scale));
  out.height = Math.max(1, Math.round(source.height * scale));
  const ctx = out.getContext("2d");
  if (!ctx) return source;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.filter = "grayscale(1) contrast(1.18)";
  ctx.drawImage(source, 0, 0, out.width, out.height);
  return out;
}

/**
 * Runs self-hosted Tesseract.js OCR (`eng` or `eng+hin`) lazily inside the browser
 * with `workerBlobURL: false` under `/ocr/*` so no external CDN or CSP violations occur.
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
    for (let i = 0; i < canvases.length; i++) {
      options.onProgress?.({
        phase: "running_ocr",
        message: `Running local OCR on page ${i + 1} of ${canvases.length}...`,
        percent: Math.round(20 + ((i + 0.5) / canvases.length) * 75),
      });
      const prepared = prepareCanvasForOcr(canvases[i]!);
      const res = await worker.recognize(prepared);
      if (res?.data?.text) texts.push(res.data.text);
    }
  } finally {
    await worker.terminate();
  }

  return texts.join("\n").trim();
}
