import "server-only";
import sharp from "sharp";
import { floodRemoveWhiteFromRgba } from "@/lib/remove-white-bg";
import { optimizeImageToWebp } from "@/lib/image-optimize.server";

const DEFAULT_THRESHOLD = 242;

/** Server: sharp raw flood-fill → high-quality WebP (alpha kept) */
export async function removeWhiteBackgroundServer(
  input: Buffer,
  threshold = DEFAULT_THRESHOLD
): Promise<Buffer> {
  const { data, info } = await sharp(input, { failOn: "none" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  floodRemoveWhiteFromRgba(data, info.width, info.height, threshold);

  const pngWithAlpha = await sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  })
    .png()
    .toBuffer();

  const { buffer } = await optimizeImageToWebp(pngWithAlpha);
  return buffer;
}
