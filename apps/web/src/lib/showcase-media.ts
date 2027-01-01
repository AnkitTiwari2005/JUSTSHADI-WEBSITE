export const SHOWCASE_VIDEO_BLOB_KEY = "site-showcase-video";
export const SHOWCASE_POSTER_BLOB_KEY = "site-showcase-poster";
export const MAX_SHOWCASE_VIDEO_BYTES = 3_500_000;

export type ByteRangeParseResult =
  | { status: 200; start: number; end: number }
  | { status: 206; start: number; end: number }
  | "unsatisfiable";

/**
 * Parses a single HTTP `Range: bytes=...` header safely for <video> seeking and loop buffering.
 */
export function parseByteRange(rangeHeader: string | null, totalLength: number): ByteRangeParseResult {
  if (!Number.isFinite(totalLength) || totalLength <= 0) return "unsatisfiable";
  if (!rangeHeader || !rangeHeader.trim()) {
    return { status: 200, start: 0, end: totalLength - 1 };
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return { status: 200, start: 0, end: totalLength - 1 };

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return "unsatisfiable";

  if (!rawStart && rawEnd) {
    const suffixLen = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) return "unsatisfiable";
    const start = Math.max(0, totalLength - suffixLen);
    return { status: 206, start, end: totalLength - 1 };
  }

  const start = Number.parseInt(rawStart!, 10);
  if (!Number.isFinite(start) || start < 0 || start >= totalLength) return "unsatisfiable";

  const parsedEnd = rawEnd ? Number.parseInt(rawEnd, 10) : totalLength - 1;
  if (!Number.isFinite(parsedEnd) || parsedEnd < start) return "unsatisfiable";

  return {
    status: 206,
    start,
    end: Math.min(totalLength - 1, parsedEnd),
  };
}

/** Validates allowed container MIME types produced after browser compression. */
export function sanitizeShowcaseMime(mime: string | null | undefined): "video/webm" | "video/mp4" | null {
  const base = String(mime ?? "").split(";")[0]?.trim().toLowerCase();
  if (base === "video/webm" || base === "video/mp4") return base;
  return null;
}
