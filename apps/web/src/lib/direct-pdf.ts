const A4_W_PT = 595.28;
const A4_H_PT = 841.89;
const MM_TO_PT = 72 / 25.4;

export type DirectPdfInk = "colour" | "bw";

// Reuse embedded @font-face data URLs across PDF exports in the same tab so repeat downloads skip font fetching & base64 work.
const persistentFontCssTexts = new Map<string, string>();
let preloadPromise: Promise<unknown> | null = null;

/** Warms up pdf-lib and modern-screenshot on button hover/focus without adding to initial page JS. */
export function preloadDirectPdf(): void {
  if (typeof window === "undefined") return;
  if (!preloadPromise) {
    preloadPromise = Promise.all([import("pdf-lib"), import("modern-screenshot")]).catch(() => {
      preloadPromise = null;
    });
  }
}

export function sanitizePdfFilename(raw: string, fallback = "JustShadi-Report.pdf"): string {
  const cleaned = raw
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
  const base = cleaned || fallback.replace(/\.pdf$/i, "");
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

function isChromiumBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /\b(Chrome|Chromium|Edg)\//.test(navigator.userAgent);
}

/** Strips residual chroma from B&W canvases so JPEG Cb/Cr channels compress cleanly with zero visual change. */
function zeroChromaGrayscale(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.round(0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!);
    d[i] = y;
    d[i + 1] = y;
    d[i + 2] = y;
  }
  ctx.putImageData(img, 0, 0);
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  if (typeof canvas.toBlob === "function") {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob) return new Uint8Array(await blob.arrayBuffer());
  }
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const comma = dataUrl.indexOf(",");
  const bin = atob(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = sanitizePdfFilename(filename);
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function waitTwoFrames(): Promise<void> {
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );
}

async function yieldToPaint(): Promise<void> {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
}

function seedFontCache(target: Map<string, string>): void {
  persistentFontCssTexts.forEach((value, key) => target.set(key, value));
}

function saveFontCache(source: Map<string, string>): void {
  source.forEach((value, key) => {
    if (!persistentFontCssTexts.has(key)) persistentFontCssTexts.set(key, value);
  });
}

function hasIncompleteImages(root: HTMLElement): boolean {
  const imgs = root.querySelectorAll("img");
  for (let i = 0; i < imgs.length; i++) {
    if (!imgs[i]!.complete) return true;
  }
  return false;
}

/**
 * Generates and downloads a multi-page A4 PDF directly from a rendered `.js-patrika-host`
 * (Janam Kundli 22p, Kundli Matching 14p, Manglik 2p) without opening the browser print dialog.
 * Reuses a single capture context and cached fonts across all pages for fast exports.
 */
export async function downloadPatrikaPdf(params: {
  root?: HTMLElement | null;
  filename: string;
  ink?: DirectPdfInk;
  marginMm?: number;
  /** Optional 0-based page indexes to export a subset of the booklet. */
  pageIndexes?: number[];
  onProgress?: (current: number, total: number) => void;
}): Promise<number> {
  const { root, filename, ink = "colour", marginMm = 6, pageIndexes, onProgress } = params;
  const scope = root ?? document;
  const host = scope.querySelector<HTMLElement>(".js-patrika-host");
  if (!host) {
    throw new Error("Printable report is not ready yet. Please try again in a second.");
  }

  const prevCapture = host.getAttribute("data-pdf-capture");
  const prevInk = host.getAttribute("data-pdf-ink");
  const marginPt = marginMm * MM_TO_PT;
  const maxW = A4_W_PT - marginPt * 2;
  const maxH = A4_H_PT - marginPt * 2;
  const chromium = isChromiumBrowser();

  try {
    const [{ PDFDocument }, { createContext, destroyContext, domToCanvas, waitUntilLoad }] = await Promise.all([
      import("pdf-lib"),
      import("modern-screenshot"),
    ]);

    host.setAttribute("data-pdf-capture", "1");
    if (ink === "bw") host.setAttribute("data-pdf-ink", "bw");
    else host.removeAttribute("data-pdf-ink");

    await document.fonts?.ready;
    if (hasIncompleteImages(host)) {
      await waitUntilLoad(host, { timeout: 15000 }).catch(() => undefined);
    }
    await waitTwoFrames();

    const allPages = Array.from(host.querySelectorAll<HTMLElement>(".js-page"));
    if (allPages.length === 0) {
      throw new Error("No pages found to export.");
    }
    const pages =
      pageIndexes && pageIndexes.length > 0
        ? Array.from(new Set(pageIndexes.filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < allPages.length)))
            .sort((a, b) => a - b)
            .map((idx) => allPages[idx]!)
        : allPages;
    if (pages.length === 0) {
      throw new Error("Select at least one page to download.");
    }

    const pdf = await PDFDocument.create();
    const bgColor = ink === "bw" ? "#ffffff" : "#fffaec";

    // Smart tiered export: crisp 1.40x (~135 DPI A4 print) keeps small Devanagari sharp while trimming ~26% PDF size & export time.
    const context = await createContext(pages[0]!, {
      scale: 1.40,
      backgroundColor: bgColor,
      font: { preferredFormat: "woff2" },
      fetch: { requestInit: { cache: "force-cache" } },
      drawImageInterval: chromium ? 0 : 40,
      features: {
        copyScrollbar: false,
        fixSvgXmlDecode: !chromium,
      },
      autoDestruct: false,
    });
    seedFontCache(context.fontCssTexts);

    try {
      for (let i = 0; i < pages.length; i++) {
        onProgress?.(i + 1, pages.length);
        const pageEl = pages[i]!;
        const rect = pageEl.getBoundingClientRect();
        context.node = pageEl;
        context.width = rect.width;
        context.height = rect.height;
        context.fontFamilies.clear();
        context.drawImageCount = 0;

        const isCover = pageEl.getAttribute("data-page") === "1" || pageEl.classList.contains("js-page-cover");
        const canvas = await domToCanvas(context);
        if (ink === "bw") zeroChromaGrayscale(canvas);
        const pageQuality = ink === "bw" ? (isCover ? 0.76 : 0.68) : isCover ? 0.80 : 0.70;
        const jpgBytes = await canvasToJpegBytes(canvas, pageQuality);
        canvas.width = 0;
        canvas.height = 0;
        const jpg = await pdf.embedJpg(jpgBytes);
        const scale = Math.min(maxW / jpg.width, maxH / jpg.height);
        const drawW = jpg.width * scale;
        const drawH = jpg.height * scale;
        const page = pdf.addPage([A4_W_PT, A4_H_PT]);
        page.drawImage(jpg, {
          x: (A4_W_PT - drawW) / 2,
          y: A4_H_PT - marginPt - drawH,
          width: drawW,
          height: drawH,
        });
        if (i === 0) saveFontCache(context.fontCssTexts);
        if (i + 1 < pages.length) await yieldToPaint();
      }
      saveFontCache(context.fontCssTexts);
    } finally {
      destroyContext(context);
    }

    const bytes = await pdf.save({ useObjectStreams: true });
    triggerPdfDownload(bytes, filename);
    return pages.length;
  } finally {
    if (prevCapture === null) host.removeAttribute("data-pdf-capture");
    else host.setAttribute("data-pdf-capture", prevCapture);
    if (prevInk === null) host.removeAttribute("data-pdf-ink");
    else host.setAttribute("data-pdf-ink", prevInk);
  }
}

/**
 * Generates and downloads a crisp A4 PDF directly from any DOM card/sheet element
 * (Biodata Maker, Wedding Budget, Family Comparison) without opening the print dialog.
 * Automatically slices tall content across multiple A4 pages when needed.
 */
export async function downloadElementPdf(params: {
  element: HTMLElement;
  filename: string;
  ink?: DirectPdfInk;
  marginMm?: number;
  backgroundColor?: string;
  revealOffscreen?: boolean;
  fitOnePage?: boolean;
  onProgress?: (current: number, total: number) => void;
}): Promise<number> {
  const {
    element,
    filename,
    ink = "colour",
    marginMm = 6,
    backgroundColor = "#ffffff",
    revealOffscreen = false,
    fitOnePage = false,
    onProgress,
  } = params;

  const prevReveal = element.getAttribute("data-pdf-capture-el");
  const prevInk = element.getAttribute("data-pdf-ink");
  const marginPt = marginMm * MM_TO_PT;
  const maxW = A4_W_PT - marginPt * 2;
  const maxH = A4_H_PT - marginPt * 2;
  const chromium = isChromiumBrowser();

  try {
    const [{ PDFDocument }, { createContext, destroyContext, domToCanvas, waitUntilLoad }] = await Promise.all([
      import("pdf-lib"),
      import("modern-screenshot"),
    ]);

    if (revealOffscreen) element.setAttribute("data-pdf-capture-el", "1");
    if (ink === "bw") element.setAttribute("data-pdf-ink", "bw");
    else element.removeAttribute("data-pdf-ink");

    await document.fonts?.ready;
    if (hasIncompleteImages(element)) {
      await waitUntilLoad(element, { timeout: 15000 }).catch(() => undefined);
    }
    await waitTwoFrames();

    onProgress?.(1, 1);
    const context = await createContext(element, {
      scale: 1.65,
      backgroundColor: ink === "bw" ? "#ffffff" : backgroundColor,
      font: { preferredFormat: "woff2" },
      fetch: { requestInit: { cache: "force-cache" } },
      drawImageInterval: chromium ? 0 : 40,
      features: {
        copyScrollbar: false,
        fixSvgXmlDecode: !chromium,
      },
      autoDestruct: false,
    });
    seedFontCache(context.fontCssTexts);

    let fullCanvas: HTMLCanvasElement;
    try {
      fullCanvas = await domToCanvas(context);
      saveFontCache(context.fontCssTexts);
    } finally {
      destroyContext(context);
    }

    if (fullCanvas.width === 0 || fullCanvas.height === 0) {
      throw new Error("Could not render PDF snapshot.");
    }

    const pdf = await PDFDocument.create();
    const fitOnePageScale = Math.min(maxW / fullCanvas.width, maxH / fullCanvas.height);
    const byWidthScale = maxW / fullCanvas.width;
    const heightAtFullWidth = fullCanvas.height * byWidthScale;

    // Fit gently onto 1 A4 page when requested or within 1.25x of a single sheet; otherwise paginate cleanly by width.
    if (ink === "bw") zeroChromaGrayscale(fullCanvas);
    if (fitOnePage || heightAtFullWidth <= maxH * 1.25) {
      const jpgBytes = await canvasToJpegBytes(fullCanvas, ink === "bw" ? 0.80 : 0.86);
      fullCanvas.width = 0;
      fullCanvas.height = 0;
      const jpg = await pdf.embedJpg(jpgBytes);
      const drawW = jpg.width * fitOnePageScale;
      const drawH = jpg.height * fitOnePageScale;
      const page = pdf.addPage([A4_W_PT, A4_H_PT]);
      page.drawImage(jpg, {
        x: (A4_W_PT - drawW) / 2,
        y: A4_H_PT - marginPt - drawH,
        width: drawW,
        height: drawH,
      });
      const bytes = await pdf.save({ useObjectStreams: true });
      triggerPdfDownload(bytes, filename);
      return 1;
    }

    const slicePxH = Math.max(100, Math.floor(maxH / byWidthScale));
    const totalPages = Math.ceil(fullCanvas.height / slicePxH);
    const sliceCanvas = document.createElement("canvas");
    sliceCanvas.width = fullCanvas.width;
    const ctx = sliceCanvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");

    for (let i = 0; i < totalPages; i++) {
      onProgress?.(i + 1, totalPages);
      const sy = i * slicePxH;
      const sh = Math.min(slicePxH, fullCanvas.height - sy);
      sliceCanvas.height = sh;
      ctx.fillStyle = ink === "bw" ? "#ffffff" : backgroundColor;
      ctx.fillRect(0, 0, sliceCanvas.width, sh);
      ctx.drawImage(fullCanvas, 0, sy, fullCanvas.width, sh, 0, 0, fullCanvas.width, sh);

      const jpg = await pdf.embedJpg(await canvasToJpegBytes(sliceCanvas, 0.9));
      const drawW = jpg.width * byWidthScale;
      const drawH = jpg.height * byWidthScale;
      const page = pdf.addPage([A4_W_PT, A4_H_PT]);
      page.drawImage(jpg, {
        x: (A4_W_PT - drawW) / 2,
        y: A4_H_PT - marginPt - drawH,
        width: drawW,
        height: drawH,
      });
    }

    const bytes = await pdf.save();
    triggerPdfDownload(bytes, filename);
    return totalPages;
  } finally {
    if (prevReveal === null) element.removeAttribute("data-pdf-capture-el");
    else element.setAttribute("data-pdf-capture-el", prevReveal);
    if (prevInk === null) element.removeAttribute("data-pdf-ink");
    else element.setAttribute("data-pdf-ink", prevInk);
  }
}
