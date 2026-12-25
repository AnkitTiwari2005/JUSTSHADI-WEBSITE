/**
 * Shares a formatted family summary via the native Web Share sheet when available,
 * falling back cleanly to clipboard copy on desktop browsers without Web Share.
 */
export async function shareFormattedSummary(params: {
  title: string;
  text: string;
  url?: string;
}): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        ...(params.url ? { url: params.url } : {}),
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
      // Fall through to clipboard copy if share API is unsupported for the payload or blocked
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(params.text);
      return "copied";
    } catch {
      return "failed";
    }
  }

  return "failed";
}
