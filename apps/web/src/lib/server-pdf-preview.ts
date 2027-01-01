import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { inflateSync } from "node:zlib";

export const MAX_SERVER_PDF_BYTES = 12 * 1024 * 1024;
export const MAX_SERVER_PDF_PAGE = 50;
export const MIN_PREVIEW_WIDTH = 400;
export const MAX_PREVIEW_WIDTH = 2000;
export const DEFAULT_PREVIEW_WIDTH = 1100;
const JPEG_QUALITY = 86;
/** A 600 dpi A4 scan is 35 million pixels. A larger picture inside a PDF is left out of the preview. */
const MAX_IMAGE_PIXELS = 40_000_000;
/** All compressed data in one file, once expanded. Far above any real biodata, far below what would sink the server. */
const MAX_INFLATED_BYTES = 160 * 1024 * 1024;

/**
 * PDF.js expands compressed streams with no limit, so a file of a few hundred KB can ask for gigabytes. Every zlib
 * stream in the file (including one wrapped inside another) is expanded here first, against a fixed allowance.
 */
export function inflatesWithinLimit(bytes: Uint8Array, limit = MAX_INFLATED_BYTES): boolean {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let left = limit;
  const admit = (data: Buffer, depth: number): boolean => {
    let out: Buffer;
    try {
      out = inflateSync(data, { maxOutputLength: left + 1, finishFlush: 2 /* Z_SYNC_FLUSH: keep truncated data */ });
    } catch (err) {
      // Not zlib data at all is fine; running past the allowance is not.
      return (err as NodeJS.ErrnoException).code !== "ERR_BUFFER_TOO_LARGE";
    }
    left -= out.length;
    if (left < 0) return false;
    return depth < 3 && out.length > 2 && out[0] === 0x78 ? admit(out, depth + 1) : true;
  };
  for (let at = buf.indexOf("stream"); at >= 0; at = buf.indexOf("stream", at + 6)) {
    if (buf.toString("latin1", Math.max(0, at - 3), at) === "end") continue;
    let start = at + 6;
    if (buf[start] === 0x0d) start++;
    if (buf[start] === 0x0a) start++;
    // 0x78 is how a zlib stream begins.
    if (buf[start] !== 0x78) continue;
    const end = buf.indexOf("endstream", start);
    if (!admit(buf.subarray(start, end < 0 ? buf.length : end), 0)) return false;
  }
  return true;
}

export interface RenderedPdfPage {
  jpeg: Buffer;
  pageCount: number;
  page: number;
  width: number;
  height: number;
}

export class PdfPreviewError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "PdfPreviewError";
    this.status = status;
  }
}

export function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 8) return false;
  const limit = Math.min(bytes.byteLength - 5, 1024);
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

interface PdfJsAssets {
  pdfjsModulePath: string;
  standardFontDataUrl?: string;
  cMapUrl?: string;
  wasmUrl?: string;
  iccUrl?: string;
}

let cachedAssets: PdfJsAssets | null = null;
let cachedCanvasMod: {
  createCanvas: (w: number, h: number) => {
    width: number;
    height: number;
    getContext: (type: "2d", opts?: Record<string, unknown>) => Record<string, unknown>;
    toBuffer: (mime: "image/jpeg", quality?: number) => Buffer;
  };
  Image: unknown;
  Path2D: unknown;
  ImageData: unknown;
} | null = null;
let cachedPdfjs: {
  getDocument: (src: Record<string, unknown>) => {
    promise: Promise<{
      numPages: number;
      getPage: (num: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number };
        render: (opts: Record<string, unknown>) => { promise: Promise<void> };
      }>;
      cleanup?: () => Promise<void>;
    }>;
    destroy?: () => Promise<void>;
  };
} | null = null;

function resolvePdfJsRoot(): string | null {
  try {
    const req = createRequire(import.meta.url);
    return path.dirname(req.resolve("pdfjs-dist/package.json"));
  } catch {
    const candidates = [
      path.resolve(process.cwd(), "node_modules/pdfjs-dist"),
      path.resolve(process.cwd(), "../../node_modules/pdfjs-dist"),
    ];
    for (const c of candidates) {
      if (fs.existsSync(path.join(c, "legacy/build/pdf.mjs"))) return c;
    }
    return null;
  }
}

function toTrailingSlashPath(dir: string): string {
  return dir.replace(/\\/g, "/").replace(/\/+$/, "") + "/";
}

function getAssets(): PdfJsAssets {
  if (cachedAssets) return cachedAssets;
  const root = resolvePdfJsRoot();
  if (!root) {
    throw new PdfPreviewError("PDF rendering engine unavailable on server.", 503);
  }
  const dirOrUndef = (sub: string) => {
    const full = path.join(root, sub);
    return fs.existsSync(full) ? toTrailingSlashPath(full) : undefined;
  };
  cachedAssets = {
    pdfjsModulePath: path.join(root, "legacy/build/pdf.mjs"),
    standardFontDataUrl: dirOrUndef("standard_fonts"),
    cMapUrl: dirOrUndef("cmaps"),
    wasmUrl: dirOrUndef("wasm"),
    iccUrl: dirOrUndef("iccs"),
  };
  return cachedAssets;
}

async function loadCanvasAndPdfjs() {
  if (!cachedCanvasMod) {
    const mod = (await import("@napi-rs/canvas")) as unknown as {
      createCanvas: NonNullable<typeof cachedCanvasMod>["createCanvas"];
      Image: unknown;
      Path2D: unknown;
      ImageData: unknown;
    };
    const g = globalThis as Record<string, unknown>;
    if (typeof g.Path2D === "undefined" && mod.Path2D) g.Path2D = mod.Path2D;
    if (typeof g.ImageData === "undefined" && mod.ImageData) g.ImageData = mod.ImageData;
    if (typeof g.Image === "undefined" && mod.Image) g.Image = mod.Image;
    cachedCanvasMod = mod;
  }
  if (!cachedPdfjs) {
    const assets = getAssets();
    const fileUrl = pathToFileURL(assets.pdfjsModulePath).href;
    // Dynamic runtime import prevents webpack from bundling node-only legacy pdf.mjs.
    cachedPdfjs = (await import(/* webpackIgnore: true */ fileUrl)) as unknown as NonNullable<typeof cachedPdfjs>;
  }
  return { canvasMod: cachedCanvasMod, pdfjs: cachedPdfjs, assets: getAssets() };
}

function buildNodeCanvasFactory(createCanvas: NonNullable<typeof cachedCanvasMod>["createCanvas"]) {
  return class ServerNodeCanvasFactory {
    create(width: number, height: number) {
      const canvas = createCanvas(Math.max(1, Math.ceil(width)), Math.max(1, Math.ceil(height)));
      return { canvas, context: canvas.getContext("2d") };
    }
    getNoAlphaContext(canvas: { getContext: (t: "2d", o?: Record<string, unknown>) => Record<string, unknown> }) {
      return canvas.getContext("2d", { alpha: false });
    }
    reset(cc: { canvas: { width: number; height: number } }, width: number, height: number) {
      cc.canvas.width = Math.max(1, Math.ceil(width));
      cc.canvas.height = Math.max(1, Math.ceil(height));
    }
    destroy(cc: { canvas: { width: number; height: number } }) {
      cc.canvas.width = 0;
      cc.canvas.height = 0;
    }
  };
}

/**
 * Renders a single PDF page server-side into a crisp white-backed JPEG using PDF.js v6 + `@napi-rs/canvas`.
 * Output is a plain `image/jpeg` that displays identically in Windows 7 Chrome 109, old Windows 10 Chrome,
 * and every modern desktop/mobile browser with zero client font/Canvas/GPU quirks.
 */
export async function renderPdfPageToJpeg(
  rawBytes: Uint8Array | Buffer,
  options: { page?: number; width?: number } = {}
): Promise<RenderedPdfPage> {
  // pdfjs-dist v6 rejects Node.js Buffer instances even though Buffer subclasses Uint8Array;
  // allocate a plain Uint8Array copy so callers can pass either Buffer or Uint8Array safely.
  const bytes = new Uint8Array(rawBytes.byteLength);
  bytes.set(rawBytes);
  if (bytes.byteLength < 8) {
    throw new PdfPreviewError("PDF file is empty or invalid.", 400);
  }
  if (bytes.byteLength > MAX_SERVER_PDF_BYTES) {
    throw new PdfPreviewError("PDF file exceeds the 12 MB preview limit.", 413);
  }
  if (!hasPdfMagicHeader(bytes)) {
    throw new PdfPreviewError("Uploaded file is not a valid PDF document.", 400);
  }

  if (!inflatesWithinLimit(bytes)) {
    throw new PdfPreviewError("PDF expands to far more data than a biodata needs.", 413);
  }

  const targetWidth = Math.max(
    MIN_PREVIEW_WIDTH,
    Math.min(MAX_PREVIEW_WIDTH, Math.round(Number(options.width) || DEFAULT_PREVIEW_WIDTH))
  );
  const requestedPage = Math.max(1, Math.min(MAX_SERVER_PDF_PAGE, Math.floor(Number(options.page) || 1)));

  const { canvasMod, pdfjs, assets } = await loadCanvasAndPdfjs();
  const NodeCanvasFactory = buildNodeCanvasFactory(canvasMod.createCanvas);

  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(0),
    verbosity: 0,
    disableFontFace: true,
    useSystemFonts: false,
    maxImageSize: MAX_IMAGE_PIXELS,
    canvasMaxAreaInBytes: MAX_IMAGE_PIXELS * 4,
    ...(assets.standardFontDataUrl ? { standardFontDataUrl: assets.standardFontDataUrl } : {}),
    ...(assets.cMapUrl ? { cMapUrl: assets.cMapUrl, cMapPacked: true } : {}),
    ...(assets.wasmUrl ? { wasmUrl: assets.wasmUrl } : {}),
    ...(assets.iccUrl ? { iccUrl: assets.iccUrl } : {}),
    CanvasFactory: NodeCanvasFactory,
  });

  try {
    const doc = await loadingTask.promise;
    const pageCount = Math.max(1, doc.numPages);
    const pageNum = Math.min(requestedPage, pageCount);
    const page = await doc.getPage(pageNum);

    const baseViewport = page.getViewport({ scale: 1 });
    const rawScale = targetWidth / Math.max(1, baseViewport.width);
    // Guard against extreme tall pages causing runaway memory allocation.
    const maxHeight = 2800;
    const clampedScale = Math.min(rawScale, maxHeight / Math.max(1, baseViewport.height));
    const viewport = page.getViewport({ scale: Math.max(0.2, clampedScale) });

    const outW = Math.max(1, Math.ceil(viewport.width));
    const outH = Math.max(1, Math.ceil(viewport.height));
    const canvas = canvasMod.createCanvas(outW, outH);
    const ctx = canvas.getContext("2d") as {
      fillStyle: string;
      fillRect: (x: number, y: number, w: number, h: number) => void;
    };
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outW, outH);

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    await doc.cleanup?.().catch(() => {});

    const jpeg = canvas.toBuffer("image/jpeg", JPEG_QUALITY);
    canvas.width = 0;
    canvas.height = 0;
    return { jpeg, pageCount, page: pageNum, width: outW, height: outH };
  } catch (err) {
    if (err instanceof PdfPreviewError) throw err;
    const msg = err instanceof Error ? err.message : "Could not render PDF page.";
    throw new PdfPreviewError(`PDF preview failed: ${msg.slice(0, 120)}`, 422);
  } finally {
    await loadingTask.destroy?.().catch(() => {});
  }
}
