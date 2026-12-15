import sharp from "sharp";

/** Decompression-bomb guard: 40 MP is far above any phone camera upload but stops 60000x60000 "zip bombs". */
const SHARP_OPTS = { limitInputPixels: 40_000_000, failOn: "error" as const };
import { WATERMARK_OVERLAY_WEBP_BASE64 } from "./watermark-assets.ts";

let cachedTileBuffer: Buffer | null = null;

function getWatermarkTileBuffer(): Buffer {
  if (!cachedTileBuffer) {
    cachedTileBuffer = Buffer.from(WATERMARK_OVERLAY_WEBP_BASE64, "base64");
  }
  return cachedTileBuffer;
}

/**
 * Strips all EXIF/GPS metadata, normalizes orientation & max dimensions to crisp WebP,
 * and composites the runtime-font-free RGBA JustShadi watermark tile cleanly onto member photos.
 */
export async function processProtectedPortrait(rawBuf: Buffer): Promise<{
  cleanBase64: string;
  watermarkedBase64: string;
  mimeType: string;
}> {
  const { data: cleanBuf, info } = await sharp(rawBuf, SHARP_OPTS)
    .rotate()
    .resize({ width: 1200, height: 1500, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  // Use the real dimensions: a floor of 120px made the tile larger than tiny images and sharp refused to composite.
  const w = Math.max(1, info.width || 720);
  const h = Math.max(1, info.height || 900);

  const scaledTile = await sharp(getWatermarkTileBuffer())
    .resize(w, h, { fit: "fill" })
    .toBuffer();

  const wmBuf = await sharp(cleanBuf)
    .composite([{ input: scaledTile, top: 0, left: 0 }])
    .webp({ quality: 82, effort: 4 })
    .toBuffer();

  return {
    cleanBase64: cleanBuf.toString("base64"),
    watermarkedBase64: wmBuf.toString("base64"),
    mimeType: "image/webp",
  };
}

/**
 * Scrubs EXIF GPS tags and normalizes verification ID images to WebP without obscuring readable text.
 */
export async function processPrivateIdImage(rawBuf: Buffer): Promise<{
  cleanBase64: string;
  mimeType: string;
}> {
  const cleanBuf = await sharp(rawBuf, SHARP_OPTS)
    .rotate()
    .resize({ width: 1600, height: 2000, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88, effort: 4 })
    .toBuffer();

  return {
    cleanBase64: cleanBuf.toString("base64"),
    mimeType: "image/webp",
  };
}
