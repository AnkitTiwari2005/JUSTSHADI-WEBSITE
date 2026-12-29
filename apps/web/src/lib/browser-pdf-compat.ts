/**
 * Detects browsers/OS builds where PDF.js v6 client-side `<canvas>` rendering can fail
 * or draw incomplete pages (e.g., Windows 7 / 8 office PCs, Chrome/Edge < 120, Firefox < 121,
 * Safari < 17.4). On those browsers, viewers automatically switch to server-rendered crisp JPEG `<img>`
 * previews so every PDF renders identically to modern laptops.
 */
export function isLegacyPdfBrowser(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  if (!ua) return false;

  // Windows 7 (6.1), Windows 8 (6.2), Windows 8.1 (6.3), IE / Trident
  if (/Windows NT 6\.[123]\b|MSIE |Trident\//i.test(ua)) return true;

  // Edge / Opera / Chrome / Chromium (PDF.js v6 relies on ES2023-2025 + newer Canvas/FontFace APIs)
  const edg = ua.match(/\bEdg\/(\d+)/i);
  if (edg && Number(edg[1]) < 120) return true;

  const opr = ua.match(/\bOPR\/(\d+)/i);
  if (opr && Number(opr[1]) < 106) return true;

  const chrome = ua.match(/\b(?:Chrome|Chromium)\/(\d+)/i);
  if (chrome && Number(chrome[1]) < 120) return true;

  // Firefox < 121 lacks Promise.withResolvers & newer CSS/FontFace bits
  const ff = ua.match(/\bFirefox\/(\d+)/i);
  if (ff && Number(ff[1]) < 121) return true;

  // Safari < 17.4 (excluding Chrome/Android UAs that include "Safari")
  if (/\bSafari\//i.test(ua) && !/\b(?:Chrome|Chromium|Edg|OPR|Android)\b/i.test(ua)) {
    const ver = ua.match(/\bVersion\/(\d+)(?:\.(\d+))?/i);
    if (ver) {
      const maj = Number(ver[1]);
      const min = Number(ver[2] ?? 0);
      if (maj < 17 || (maj === 17 && min < 4)) return true;
    }
  }

  return false;
}

/**
 * Checks whether native browser runtime was missing `Promise.withResolvers` before our polyfills ran.
 * Kept as a simple helper so tests and components share one threshold.
 */
export const MAX_POST_PDF_PREVIEW_BYTES = 4_200_000; // safely below Vercel's 4.5 MB serverless body cap
