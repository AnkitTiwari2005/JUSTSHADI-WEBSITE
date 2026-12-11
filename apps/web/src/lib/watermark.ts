import sharp from "sharp";
import { WATERMARK_OVERLAY_WEBP_BASE64 } from "./watermark-assets";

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
  const { data: cleanBuf, info } = await sharp(rawBuf)
    .rotate()
    .resize({ width: 1200, height: 1500, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  const w = Math.max(120, info.width || 720);
  const h = Math.max(120, info.height || 900);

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
  const cleanBuf = await sharp(rawBuf)
    .rotate()
    .resize({ width: 1600, height: 2000, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88, effort: 4 })
    .toBuffer();

  return {
    cleanBase64: cleanBuf.toString("base64"),
    mimeType: "image/webp",
  };
}
