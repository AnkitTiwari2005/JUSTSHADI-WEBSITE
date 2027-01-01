import { deflate, packNibbles, toPaletteImage } from "./pdf-page-image";

const A4_W_PT = 595.28;
const A4_H_PT = 841.89;
const MM_TO_PT = 72 / 25.4;

export type DirectPdfInk = "colour" | "bw";

// Reuse embedded @font-face data URLs across PDF exports in the same tab so repeat downloads skip font fetching & base64 work.
const persistentFontCssCache = new Map<string, string>();
let preloadPromise: Promise<unknown> | null = null;

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function resolveCssUrl(rawUrl: string, baseHref: string | null): string {
  try {
    return new URL(rawUrl, baseHref || window.location.href).href;
  } catch {
    return rawUrl;
  }
}

/** Whether a font file with this unicode-range is needed. Files that hold the basic Latin letters always are. */
function coversText(unicodeRange: string, codePoints: number[]): boolean {
  if (!unicodeRange) return true;
  const ranges = unicodeRange.split(",").map((part) => {
    const [from, to] = part.trim().replace(/^u\+/i, "").split("-");
    const lo = parseInt(from!.replace(/\?/g, "0"), 16);
    return [lo, parseInt((to ?? from!).replace(/\?/g, "F"), 16)] as const;
  });
  const has = (cp: number) => ranges.some(([lo, hi]) => cp >= lo && cp <= hi);
  return has(0x41) || codePoints.some(has);
}

/**
 * Builds a guaranteed-safe @font-face stylesheet containing ONLY successfully fetched data: URLs.
 * If a .woff2 asset fails (firewall/offline/CDN blip), that rule is omitted so SVG <foreignObject>
 * never fails to load and falls back cleanly to system fonts (e.g., Nirmala UI / Georgia) instead of blank pages.
 */
async function buildSafeFontCss(root: HTMLElement): Promise<string> {
  const hasDevanagari = /\p{Script=Devanagari}/u.test(root.textContent || "");
  const isClassicBooklet = root.classList.contains("js-patrika") || root.classList.contains("js-pdf-classic-theme");
  const baseFamilies = isClassicBooklet
    ? ["cormorant garamond", "dm sans"]
    : ["playfair display", "lato", "cormorant garamond", "dm sans"];
  const wanted = hasDevanagari ? [...baseFamilies, "noto serif devanagari"] : baseFamilies;
  const rules: { cssText: string; href: string | null; key: string }[] = [];
  // Characters beyond basic punctuation, so that a subset file nobody needs is not embedded on every page.
  const beyondAscii = Array.from(new Set(Array.from(root.textContent || "", (c) => c.codePointAt(0)!))).filter((cp) => cp > 0xa0);
  for (const sheet of Array.from(document.styleSheets)) {
    let cssRules: CSSRuleList;
    try {
      cssRules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(cssRules)) {
      if (rule.constructor?.name !== "CSSFontFaceRule") continue;
      const ffRule = rule as CSSFontFaceRule;
      const fam = (ffRule.style.getPropertyValue("font-family") || "").toLowerCase();
      if (!wanted.some((w) => fam.includes(w))) continue;
      const src = ffRule.style.getPropertyValue("src") || "";
      if (!src.includes("url(") || !src.includes("woff2")) continue;
      if (!coversText(ffRule.style.getPropertyValue("unicode-range"), beyondAscii)) continue;
      rules.push({ cssText: ffRule.cssText, href: sheet.href, key: ffRule.cssText });
    }
  }
  if (!rules.length) return "";
  const urlRe = /url\((['"]?)([^'")]+)\1\)\s*format\((['"]?)woff2\3\)/;
  const embedded = await Promise.all(
    rules.map(async ({ cssText, href, key }) => {
      const cached = persistentFontCssCache.get(key);
      if (cached) return cached;
      const m = cssText.match(urlRe);
      if (!m) return "";
      const absUrl = resolveCssUrl(m[2]!, href);
      if (absUrl.startsWith("data:")) {
        persistentFontCssCache.set(key, cssText);
        return cssText;
      }
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 3500);
      try {
        const res = await fetch(absUrl, { cache: "force-cache", signal: ctrl.signal });
        if (!res.ok) return "";
        const b64 = arrayBufferToBase64(await res.arrayBuffer());
        const out = cssText.replace(/src:\s*[^;]+;/i, `src: url("data:font/woff2;base64,${b64}") format("woff2");`);
        persistentFontCssCache.set(key, out);
        return out;
      } catch {
        return "";
      } finally {
        window.clearTimeout(timer);
      }
    }),
  );
  return embedded.filter(Boolean).join("\n");
}

const UNFREEZE_BOTH_TAGS = new Set([
  "SPAN",
  "P",
  "H1",
  "H2",
  "H3",
  "H4",
  "B",
  "STRONG",
  "EM",
  "I",
  "SMALL",
  "LABEL",
  "LI",
  "A",
]);
const KEEP_HEIGHT_CLASSES = ["js-page", "js-page-body", "js-toran", "js-page-head", "js-page-foot", "js-h-rule", "js-page-om"];

/** Ensures Devanagari webfonts are fully loaded before SVG foreignObject capture so metrics never drift. */
async function ensureCaptureFonts(root: HTMLElement): Promise<void> {
  const fonts = document.fonts;
  if (!fonts) return;
  if (/\p{Script=Devanagari}/u.test(root.textContent || "")) {
    await Promise.allSettled([
      fonts.load('400 16px "Noto Serif Devanagari"'),
      fonts.load('600 16px "Noto Serif Devanagari"'),
      fonts.load('700 16px "Noto Serif Devanagari"'),
    ]);
  }
  await fonts.ready;
}

/**
 * Strips frozen pixel width/height copied by modern-screenshot from getComputedStyle() on text and
 * auto-height container nodes. Without this, even a 0.5px kerning or fallback-font difference inside
 * SVG <foreignObject> causes single-line spans to wrap and clip straight into neighboring boxes.
 */
function unfreezeClonedTextBoxes(origRoot: Node, clonedRoot: Node): void {
  const stack: [Node, Node][] = [[origRoot, clonedRoot]];
  while (stack.length) {
    const [orig, cloned] = stack.pop()!;
    if (orig.nodeType === 1 && cloned.nodeType === 1) {
      const origEl = orig as HTMLElement;
      const cloneEl = cloned as HTMLElement;
      const tag = origEl.tagName;
      if (!(origEl instanceof SVGElement) && !(cloneEl instanceof SVGElement)) {
        const cls = origEl.className;
        const classStr = typeof cls === "string" ? cls : "";
        // modern-screenshot strips `position` on the root node (r=true); restore `relative` on .js-page
        // so ::before (inner hairline) and ::after (classic corner lotus) anchor inside its padding box.
        if (orig === origRoot && classStr.split(/\s+/).includes("js-page")) {
          cloneEl.style.setProperty("position", "relative");
        }
        const keepBox =
          origEl.hasAttribute("data-pdf-keep-box") ||
          KEEP_HEIGHT_CLASSES.some((c) => classStr.split(/\s+/).includes(c));
        if (!keepBox) {
          const origStyle = origEl.style;
          const pos = cloneEl.style.position;
          const isPinned = pos === "absolute" || pos === "fixed";
          const hasText = Boolean((origEl.textContent || "").trim());
          // Restore keyword grid tracks (auto/max-content) that getComputedStyle resolves to frozen pixels.
          if (classStr.split(/\s+/).includes("js-page-foot-plain")) {
            cloneEl.style.gridTemplateColumns = "1fr auto 1fr";
          } else if (origStyle.gridTemplateColumns && /\b(auto|min-content|max-content|fit-content)\b/.test(origStyle.gridTemplateColumns)) {
            cloneEl.style.gridTemplateColumns = origStyle.gridTemplateColumns;
          }
          if (!isPinned && hasText) {
            if (UNFREEZE_BOTH_TAGS.has(tag)) {
              if (!origStyle.width) {
                cloneEl.style.removeProperty("width");
                cloneEl.style.removeProperty("inline-size");
                cloneEl.style.removeProperty("min-inline-size");
                cloneEl.style.removeProperty("max-inline-size");
              }
              if (!origStyle.flexBasis) {
                cloneEl.style.removeProperty("flex-basis");
              }
              if (!origStyle.height) {
                cloneEl.style.removeProperty("height");
                cloneEl.style.removeProperty("block-size");
                cloneEl.style.removeProperty("min-block-size");
              }
              cloneEl.style.removeProperty("font-kerning");
              cloneEl.style.removeProperty("perspective-origin");
              cloneEl.style.removeProperty("transform-origin");
            } else if ((tag === "DIV" || tag === "SECTION" || tag === "ARTICLE") && !origStyle.height) {
              cloneEl.style.removeProperty("height");
              cloneEl.style.removeProperty("block-size");
              cloneEl.style.removeProperty("min-block-size");
              cloneEl.style.removeProperty("font-kerning");
            } else if ((tag === "TD" || tag === "TH") && !origStyle.height) {
              cloneEl.style.removeProperty("height");
              cloneEl.style.removeProperty("block-size");
              cloneEl.style.removeProperty("min-block-size");
              cloneEl.style.removeProperty("font-kerning");
            }
          }
        }
      }
      const oChildren = origEl.childNodes;
      const cChildren = cloneEl.childNodes;
      const len = Math.min(oChildren.length, cChildren.length);
      for (let i = len - 1; i >= 0; i--) {
        stack.push([oChildren[i]!, cChildren[i]!]);
      }
    }
  }
}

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

function shrinkCanvas(source: HTMLCanvasElement, ratio: number): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = Math.round(source.width * ratio);
  out.height = Math.round(source.height * ratio);
  const ctx = out.getContext("2d");
  if (!ctx) return source;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, out.width, out.height);
  return out;
}

/** Largest colour error at which a palette image is still indistinguishable; above it (photo, wide gradient) JPEG is used. */
const MAX_PALETTE_ERROR = 30;

/** Adds the page as a lossless palette image. Returns null when the artwork needs more colours than that holds. */
async function embedPaletteImage(
  lib: typeof import("pdf-lib"),
  pdf: import("pdf-lib").PDFDocument,
  canvas: HTMLCanvasElement,
  maxColors: number,
): Promise<import("pdf-lib").PDFRef | null> {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const { width, height } = canvas;
  const img = toPaletteImage(ctx.getImageData(0, 0, width, height).data, maxColors);
  if (img.error > MAX_PALETTE_ERROR) return null;
  const bits = img.colors <= 16 ? 4 : 8;
  const data = await deflate(bits === 4 ? packNibbles(img.indices, width, height) : img.indices);
  const hex = Array.from(img.palette, (v) => v.toString(16).padStart(2, "0")).join("");
  return pdf.context.register(
    pdf.context.stream(data, {
      Type: "XObject",
      Subtype: "Image",
      Width: width,
      Height: height,
      BitsPerComponent: bits,
      ColorSpace: ["Indexed", "DeviceRGB", img.colors - 1, lib.PDFHexString.of(hex)],
      Filter: "FlateDecode",
    }),
  );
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

function seedFontCache(_target: Map<string, string>): void {
  // Handled directly via buildSafeFontCss() so failed .woff2 URLs are never emitted into SVG <style>.
}

function saveFontCache(_source: Map<string, string>): void {
  // Handled directly inside buildSafeFontCss().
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
    const [lib, { createContext, destroyContext, domToCanvas, waitUntilLoad }] = await Promise.all([
      import("pdf-lib"),
      import("modern-screenshot"),
    ]);
    const { PDFDocument } = lib;
    // Older browsers without CompressionStream keep the JPEG export.
    const usePalette = typeof CompressionStream === "function";

    host.setAttribute("data-pdf-capture", "1");
    if (ink === "bw") host.setAttribute("data-pdf-ink", "bw");
    else host.removeAttribute("data-pdf-ink");

    await ensureCaptureFonts(host);
    const safeFontCss = await buildSafeFontCss(host);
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

    // 1.75x (about 170 DPI on A4) keeps small Devanagari and chart labels crisp; palette images keep that small.
    let activePage: HTMLElement = pages[0]!;
    const context = await createContext(pages[0]!, {
      scale: usePalette ? 1.75 : 1.4,
      backgroundColor: bgColor,
      font: safeFontCss ? { cssText: safeFontCss } : false,
      fetch: { requestInit: { cache: "force-cache" } },
      drawImageInterval: chromium ? 0 : 40,
      features: {
        copyScrollbar: false,
        fixSvgXmlDecode: !chromium,
      },
      onCloneNode: (cloned) => unfreezeClonedTextBoxes(activePage, cloned),
      autoDestruct: false,
    });
    seedFontCache(context.fontCssTexts);

    try {
      for (let i = 0; i < pages.length; i++) {
        onProgress?.(i + 1, pages.length);
        const pageEl = pages[i]!;
        activePage = pageEl;
        const rect = pageEl.getBoundingClientRect();
        context.node = pageEl;
        context.width = rect.width;
        context.height = rect.height;
        context.fontFamilies.clear();
        context.drawImageCount = 0;

        const isCover = pageEl.getAttribute("data-page") === "1" || pageEl.classList.contains("js-page-cover");
        const canvas = await domToCanvas(context);
        if (ink === "bw") zeroChromaGrayscale(canvas);
        const paletteRef = usePalette ? await embedPaletteImage(lib, pdf, canvas, ink === "bw" ? 16 : isCover ? 256 : 128) : null;
        // A page that has to be a JPEG (a photograph, a wide gradient) is reduced to 1.4x first, so that it is never a
        // bigger file than the all-JPEG export was.
        const jpg = paletteRef ? null : await pdf.embedJpg(await canvasToJpegBytes(usePalette ? shrinkCanvas(canvas, 1.4 / 1.75) : canvas, isCover ? 0.82 : 0.72));
        const scale = Math.min(maxW / canvas.width, maxH / canvas.height);
        const drawW = canvas.width * scale;
        const drawH = canvas.height * scale;
        canvas.width = 0;
        canvas.height = 0;
        const page = pdf.addPage([A4_W_PT, A4_H_PT]);
        const at = { x: (A4_W_PT - drawW) / 2, y: A4_H_PT - marginPt - drawH };
        if (jpg) {
          page.drawImage(jpg, { ...at, width: drawW, height: drawH });
        } else {
          const name = page.node.newXObject("PageImage", paletteRef!);
          page.pushOperators(lib.pushGraphicsState(), lib.concatTransformationMatrix(drawW, 0, 0, drawH, at.x, at.y), lib.drawObject(name), lib.popGraphicsState());
        }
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

    await ensureCaptureFonts(element);
    const safeFontCss = await buildSafeFontCss(element);
    if (hasIncompleteImages(element)) {
      await waitUntilLoad(element, { timeout: 15000 }).catch(() => undefined);
    }
    await waitTwoFrames();

    onProgress?.(1, 1);
    const context = await createContext(element, {
      scale: 1.65,
      backgroundColor: ink === "bw" ? "#ffffff" : backgroundColor,
      font: safeFontCss ? { cssText: safeFontCss } : false,
      fetch: { requestInit: { cache: "force-cache" } },
      drawImageInterval: chromium ? 0 : 40,
      features: {
        copyScrollbar: false,
        fixSvgXmlDecode: !chromium,
      },
      onCloneNode: (cloned) => unfreezeClonedTextBoxes(element, cloned),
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
