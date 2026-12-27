/**
 * Files that staff open (biodata sent by families and brokers) are untrusted. A blob: URL shown as a page
 * runs as this site's own origin, with the signed-in person's cookie, so only formats that a browser can
 * display and never execute may be opened that way. Everything else is downloaded.
 *
 * The decision comes from the file's own first bytes. Its name and declared type are chosen by whoever made
 * the file, and the browser is given the type found here, never the declared one.
 */
export type ViewableType =
  | "application/pdf"
  | "image/jpeg"
  | "image/png"
  | "image/gif"
  | "image/webp"
  | "image/bmp"
  | "image/heic";

const HEIC_BRANDS = ["heic", "heix", "hevc", "mif1", "msf1"];

export function sniffViewableType(head: Uint8Array): ViewableType | null {
  const starts = (...bytes: number[]) => bytes.every((byte, i) => head[i] === byte);
  const ascii = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));

  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  // "BM" alone is too common in plain text; the four reserved bytes of a real bitmap are zero.
  if (ascii(0, 2) === "BM" && head.length >= 10 && head.slice(6, 10).every((byte) => byte === 0)) return "image/bmp";
  if (ascii(4, 8) === "ftyp" && HEIC_BRANDS.includes(ascii(8, 12))) return "image/heic";
  return null;
}

/** A copy of the file that is safe to show in the page or in a new tab, or null if it must not be shown. */
export async function viewableCopy(file: Blob): Promise<Blob | null> {
  const type = sniffViewableType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  return type ? new Blob([file], { type }) : null;
}

/** SVG is an image that can carry script, so it is refused as an upload altogether. */
export function isScriptableImage(file: { name: string; type: string }): boolean {
  return /\.svgz?$/i.test(file.name) || file.type.toLowerCase().startsWith("image/svg");
}

/** Saves the file to the computer without ever rendering it here. */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(new Blob([file], { type: "application/octet-stream" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Only for a blob returned by viewableCopy. */
export function openViewableInNewTab(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
