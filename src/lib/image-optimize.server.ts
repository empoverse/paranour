import "server-only";
import sharp from "sharp";

const MAX_EDGE = 2000;
/** Sharp quality 1–100 — high fidelity WebP */
const WEBP_QUALITY = 92;
const WEBP_ALPHA_QUALITY = 100;

export type OptimizedImage = {
  buffer: Buffer;
  contentType: "image/webp";
  ext: "webp";
};

/**
 * Resize (no upscale) + encode WebP with alpha preserved.
 * Skips animated GIF / SVG — caller should pass those through unchanged.
 */
export async function optimizeImageToWebp(input: Buffer): Promise<OptimizedImage> {
  const buffer = await sharp(input, { failOn: "none" })
    .rotate() // honor EXIF orientation
    .resize({
      width: MAX_EDGE,
      height: MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({
      quality: WEBP_QUALITY,
      alphaQuality: WEBP_ALPHA_QUALITY,
      effort: 4,
      smartSubsample: true,
    })
    .toBuffer();

  return { buffer, contentType: "image/webp", ext: "webp" };
}

export function shouldSkipServerOptimize(contentType: string) {
  return contentType === "image/gif" || contentType === "image/svg+xml";
}
