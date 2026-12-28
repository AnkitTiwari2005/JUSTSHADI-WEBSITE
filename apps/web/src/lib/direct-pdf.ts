const A4_W_PT = 595.28;
const A4_H_PT = 841.89;
const MM_TO_PT = 72 / 25.4;

export type DirectPdfInk = "colour" | "bw";

export function sanitizePdfFilename(raw: string, fallback = "JustShadi-Report.pdf"): string {
  const cleaned = raw
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
  const base = cleaned || fallback.replace(/\.pdf$/i, "");
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(",");
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const bin = atob(b64);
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

/**
 * Generates and downloads a multi-page A4 PDF directly from a rendered `.js-patrika-host`
 * (Janam Kundli 22p, Kundli Matching 14p, Manglik 2p) without opening the browser print dialog.
 * Preserves Devanagari ligatures, North Indian SVG charts, and exact per-page breaks.
 */
export async function downloadPatrikaPdf(params: {
  root?: HTMLElement | null;
  filename: string;
  ink?: DirectPdfInk;
  marginMm?: number;
  onProgress?: (current: number, total: number) => void;
}): Promise<number> {
  const { root, filename, ink = "colour", marginMm = 6, onProgress } = params;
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

  try {
    const [{ PDFDocument }, { domToJpeg, waitUntilLoad }] = await Promise.all([
      import("pdf-lib"),
      import("modern-screenshot"),
    ]);

    host.setAttribute("data-pdf-capture", "1");
    if (ink === "bw") host.setAttribute("data-pdf-ink", "bw");
    else host.removeAttribute("data-pdf-ink");

    await document.fonts?.ready;
    await waitUntilLoad(host, { timeout: 15000 }).catch(() => undefined);
    await waitTwoFrames();

    const pages = Array.from(host.querySelectorAll<HTMLElement>(".js-page"));
    if (pages.length === 0) {
      throw new Error("No pages found to export.");
    }

    const pdf = await PDFDocument.create();
    const bgColor = ink === "bw" ? "#ffffff" : "#fffaec";

    for (let i = 0; i < pages.length; i++) {
      onProgress?.(i + 1, pages.length);
      const pageEl = pages[i]!;
      const jpegUrl = await domToJpeg(pageEl, {
        scale: 1.55,
        quality: 0.78,
        backgroundColor: bgColor,
        font: { preferredFormat: "woff2" },
        fetch: { requestInit: { cache: "force-cache" } },
      });
      const jpg = await pdf.embedJpg(dataUrlToUint8Array(jpegUrl));
      const scale = Math.min(maxW / jpg.width, maxH / jpg.height);
      const drawW = jpg.width * scale;
      const drawH = jpg.height * scale;
      const page = pdf.addPage([A4_W_PT, A4_H_PT]);
      page.drawRectangle({
        x: 0,
        y: 0,
        width: A4_W_PT,
        height: A4_H_PT,
        color: undefined,
      });
      page.drawImage(jpg, {
        x: (A4_W_PT - drawW) / 2,
        y: A4_H_PT - marginPt - drawH,
        width: drawW,
        height: drawH,
      });
    }

    const bytes = await pdf.save();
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

  try {
    const [{ PDFDocument }, { domToCanvas, waitUntilLoad }] = await Promise.all([
      import("pdf-lib"),
      import("modern-screenshot"),
    ]);

    if (revealOffscreen) element.setAttribute("data-pdf-capture-el", "1");
    if (ink === "bw") element.setAttribute("data-pdf-ink", "bw");
    else element.removeAttribute("data-pdf-ink");

    await document.fonts?.ready;
    await waitUntilLoad(element, { timeout: 15000 }).catch(() => undefined);
    await waitTwoFrames();

    onProgress?.(1, 1);
    const fullCanvas = await domToCanvas(element, {
      scale: 1.65,
      backgroundColor: ink === "bw" ? "#ffffff" : backgroundColor,
      font: { preferredFormat: "woff2" },
      fetch: { requestInit: { cache: "force-cache" } },
    });

    if (fullCanvas.width === 0 || fullCanvas.height === 0) {
      throw new Error("Could not render PDF snapshot.");
    }

    const pdf = await PDFDocument.create();
    const fitOnePageScale = Math.min(maxW / fullCanvas.width, maxH / fullCanvas.height);
    const byWidthScale = maxW / fullCanvas.width;
    const heightAtFullWidth = fullCanvas.height * byWidthScale;

    // Fit gently onto 1 A4 page when requested or within 1.25x of a single sheet; otherwise paginate cleanly by width.
    if (fitOnePage || heightAtFullWidth <= maxH * 1.25) {
      const jpegUrl = fullCanvas.toDataURL("image/jpeg", 0.91);
      const jpg = await pdf.embedJpg(dataUrlToUint8Array(jpegUrl));
      const drawW = jpg.width * fitOnePageScale;
      const drawH = jpg.height * fitOnePageScale;
      const page = pdf.addPage([A4_W_PT, A4_H_PT]);
      page.drawImage(jpg, {
        x: (A4_W_PT - drawW) / 2,
        y: A4_H_PT - marginPt - drawH,
        width: drawW,
        height: drawH,
      });
      const bytes = await pdf.save();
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

      const jpg = await pdf.embedJpg(dataUrlToUint8Array(sliceCanvas.toDataURL("image/jpeg", 0.9)));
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
