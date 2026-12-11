"use client";

export interface PreparedPhotoResult {
  file: File;
  dataUrl: string;
  sizeLabel: string;
}

function formatByteSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function decodeImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof window !== "undefined" && typeof window.createImageBitmap === "function") {
    try {
      return await window.createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // Fallback below for formats or browsers without ImageBitmap orientation support
    }
  }
  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode"));
    };
    img.src = url;
  });
}

async function renderJpegBlob(
  decoded: ImageBitmap | HTMLImageElement,
  maxSide: number,
  quality: number
): Promise<{ blob: Blob; dataUrl: string }> {
  const width = "naturalWidth" in decoded ? decoded.naturalWidth : decoded.width;
  const height = "naturalHeight" in decoded ? decoded.naturalHeight : decoded.height;
  const scale = Math.min(1, maxSide / Math.max(1, width, height));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(decoded, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("JPEG encoding failed"))),
      "image/jpeg",
      quality
    );
  });
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  return { blob, dataUrl };
}

/**
 * Compresses camera photos (5-15 MB) client-side down to ~200-600 KB while honoring EXIF portrait orientation.
 */
export async function compressPhotoForUpload(
  file: File,
  opts?: { maxSide?: number; targetBytes?: number }
): Promise<PreparedPhotoResult> {
  const maxSide = opts?.maxSide ?? 1600;
  const targetBytes = opts?.targetBytes ?? 1.5 * 1024 * 1024;
  const isHeic = /\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type);

  if (!file.type.startsWith("image/") && !isHeic) {
    throw new Error("Please select a valid JPEG, PNG, or WebP photo.");
  }

  let decoded: ImageBitmap | HTMLImageElement;
  try {
    decoded = await decodeImage(file);
  } catch {
    if (isHeic) {
      throw new Error(
        "This iPhone photo format (HEIC) could not open here. Export as JPEG or set Camera -> Formats -> Most Compatible."
      );
    }
    throw new Error("This image file could not be read. Please choose another JPG or PNG portrait.");
  }

  try {
    let encoded = await renderJpegBlob(decoded, maxSide, 0.86);
    if (encoded.blob.size > targetBytes) {
      encoded = await renderJpegBlob(decoded, Math.min(1280, maxSide), 0.78);
    }

    const baseName = (file.name || "portrait").replace(/\.[^.]+$/, "");
    const compressedFile = new File([encoded.blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      dataUrl: encoded.dataUrl,
      sizeLabel: formatByteSize(compressedFile.size),
    };
  } finally {
    if ("close" in decoded && typeof decoded.close === "function") {
      decoded.close();
    }
  }
}
