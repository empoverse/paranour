import "server-only";
import sharp from "sharp";
import { floodRemoveWhiteFromRgba } from "@/lib/remove-white-bg";

const DEFAULT_THRESHOLD = 242;

/** Server: sharp raw flood-fill → PNG */
export async function removeWhiteBackgroundServer(
  input: Buffer,
  threshold = DEFAULT_THRESHOLD
): Promise<Buffer> {
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  floodRemoveWhiteFromRgba(data, info.width, info.height, threshold);

  return sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  })
    .png()
    .toBuffer();
}
