/**
 * "Download PDF": the browser's own Save-as-PDF writes the file. It keeps text and charts as vectors, so the file
 * is small, sharp and quick. Where a browser has no print window (most in-app browsers), the caller's
 * picture-based file is used instead.
 */
import { printThenRelease } from "./print-ink.ts";

/** In-app browsers and web views whose print() does nothing. */
export function printDialogBlocked(userAgent: string): boolean {
  if (/; wv\)/.test(userAgent)) return true;
  if (/FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|Snapchat|LinkedInApp|WhatsApp|\bLine\//.test(userAgent)) return true;
  // An iPhone or iPad web view does not call itself Safari; Safari, Chrome and Firefox there all do.
  return /iPhone|iPad|iPod/.test(userAgent) && !/Safari\//.test(userAgent);
}

/** The name the Save window suggests. Keeps Hindi and other scripts; drops only what a file name cannot hold. */
export function pdfTitle(filename: string): string {
  const name = filename
    .replace(/\.pdf$/i, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  return Array.from(name).slice(0, 96).join("") || "JustShadi-Report";
}

/**
 * Opens the print window with the file already named. Returns false, having undone everything, when the browser
 * did not open one.
 */
export function openSaveAsPdf(filename: string, undo?: () => void): boolean {
  if (printDialogBlocked(navigator.userAgent)) {
    undo?.();
    return false;
  }
  const previousTitle = document.title;
  let started = false;
  const mark = () => {
    started = true;
  };
  window.addEventListener("beforeprint", mark);
  document.title = pdfTitle(filename);
  const release = printThenRelease(() => {
    document.title = previousTitle;
    undo?.();
  });
  window.removeEventListener("beforeprint", mark);
  if (!started) release();
  return started;
}

/** Lets the page finish laying out (and a just-shown notice appear) before the print window freezes it. */
export async function settleBeforePrint(): Promise<void> {
  await document.fonts?.ready;
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

export function saveAsPdfHint(lang: string): string {
  return lang === "hi"
    ? "खुलने वाली विंडो में 'Save as PDF' चुनें और सेव करें।"
    : "In the window that opens, choose 'Save as PDF', then Save.";
}

/** False in browsers with no print window, where the file is built on the page instead. */
export function canOpenSaveAsPdf(): boolean {
  return !printDialogBlocked(navigator.userAgent);
}
