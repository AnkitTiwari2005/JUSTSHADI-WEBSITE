export interface ServerPdfPreviewEntry {
  objectUrl: string;
  pageCount: number;
  width: number;
  blob: Blob;
}

const MAX_CACHE_ENTRIES = 12;
const DEFAULT_FETCH_TIMEOUT_MS = 9500;

const previewCache = new Map<string, ServerPdfPreviewEntry>();
const inflightRequests = new Map<string, Promise<ServerPdfPreviewEntry>>();

function fingerprintPdfBytes(bytes: Uint8Array): string {
  const len = bytes.byteLength;
  let head = "";
  const headEnd = Math.min(len, 24);
  for (let i = 0; i < headEnd; i++) head += bytes[i]!.toString(16).padStart(2, "0");
  let mid = "";
  const midStart = Math.max(0, Math.floor(len / 2) - 8);
  const midEnd = Math.min(len, midStart + 16);
  for (let i = midStart; i < midEnd; i++) mid += bytes[i]!.toString(16).padStart(2, "0");
  let tail = "";
  const tailStart = Math.max(headEnd, len - 24);
  for (let i = tailStart; i < len; i++) tail += bytes[i]!.toString(16).padStart(2, "0");
  return `${len}:${head}:${mid}:${tail}`;
}

function makeCacheKey(bytes: Uint8Array, page: number, width: number): string {
  return `${fingerprintPdfBytes(bytes)}:p${page}:w${width}`;
}

function touchCache(key: string, entry: ServerPdfPreviewEntry): void {
  previewCache.delete(key);
  previewCache.set(key, entry);
  while (previewCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldEntry = previewCache.get(oldestKey);
    previewCache.delete(oldestKey);
    if (oldEntry && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
      try {
        URL.revokeObjectURL(oldEntry.objectUrl);
      } catch {
        // ignore revoke failures
      }
    }
  }
}

export function getCachedServerPdfPreview(
  bytes: Uint8Array,
  page: number,
  width = 1500
): ServerPdfPreviewEntry | null {
  const exactKey = makeCacheKey(bytes, page, width);
  const exact = previewCache.get(exactKey);
  if (exact) {
    touchCache(exactKey, exact);
    return exact;
  }
  // Reuse any cached higher-or-equal resolution entry for the exact same PDF page
  const prefix = `${fingerprintPdfBytes(bytes)}:p${page}:w`;
  let best: ServerPdfPreviewEntry | null = null;
  let bestKey = "";
  for (const [k, entry] of previewCache.entries()) {
    if (k.startsWith(prefix) && entry.width >= Math.min(width, 1400)) {
      if (!best || entry.width > best.width) {
        best = entry;
        bestKey = k;
      }
    }
  }
  if (best && bestKey) {
    touchCache(bestKey, best);
    return best;
  }
  return null;
}

/**
 * Fetches a crisp server-rendered JPEG page from `/api/studio/pdf-preview`,
 * deduplicating concurrent requests (so BiodataDocumentPane preview and scanned-PDF OCR
 * share one single network round-trip) with a Chrome-109-safe timeout.
 */
export async function fetchServerPdfPreview(params: {
  bytes: Uint8Array;
  page: number;
  width?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  fallbackPageCount?: number;
  forceRefresh?: boolean;
}): Promise<ServerPdfPreviewEntry> {
  const page = Math.max(1, Math.floor(params.page || 1));
  const width = Math.max(600, Math.min(2000, Math.round(params.width || 1500)));
  const key = makeCacheKey(params.bytes, page, width);

  if (!params.forceRefresh) {
    const cached = getCachedServerPdfPreview(params.bytes, page, width);
    if (cached) return cached;

    const existing = inflightRequests.get(key);
    if (existing) return existing;
  }

  const run = (async (): Promise<ServerPdfPreviewEntry> => {
    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, params.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(`/api/studio/pdf-preview?page=${page}&width=${width}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/pdf" },
        body: new Uint8Array(params.bytes.slice(0)),
        signal: controller.signal,
      });
      if (!res.ok) {
        let errText = `Server preview failed (HTTP ${res.status})`;
        try {
          const j = (await res.json()) as { error?: string };
          if (j?.error) errText = j.error;
        } catch {
          // keep default status text
        }
        throw new Error(errText);
      }
      const total = Number(res.headers.get("X-PDF-Page-Count") || 0) || params.fallbackPageCount || 1;
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const entry: ServerPdfPreviewEntry = { objectUrl, pageCount: total, width, blob };
      touchCache(key, entry);
      return entry;
    } catch (err) {
      if (timedOut) {
        throw new Error("Server PDF preview timed out.");
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, run);
  if (!params.signal) return run;
  if (params.signal.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  return new Promise<ServerPdfPreviewEntry>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    params.signal!.addEventListener("abort", onAbort, { once: true });
    run.then(
      (entry) => {
        params.signal!.removeEventListener("abort", onAbort);
        resolve(entry);
      },
      (err) => {
        params.signal!.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}
