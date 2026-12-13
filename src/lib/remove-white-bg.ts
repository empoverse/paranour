/**
 * Browser-safe white-background removal (edge flood-fill).
 * Server sharp version lives in remove-white-bg.server.ts — do not import sharp here.
 */

const DEFAULT_THRESHOLD = 242;

function isNearWhite(r: number, g: number, b: number, a: number, threshold: number) {
  if (a < 16) return true;
  return r >= threshold && g >= threshold && b >= threshold;
}

export function floodRemoveWhiteFromRgba(
  data: Uint8ClampedArray | Buffer,
  width: number,
  height: number,
  threshold = DEFAULT_THRESHOLD
) {
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];

  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = y * width + x;
    if (visited[i]) return;
    const o = i * 4;
    if (!isNearWhite(data[o], data[o + 1], data[o + 2], data[o + 3], threshold)) return;
    visited[i] = 1;
    stack.push(i);
  };

  for (let x = 0; x < width; x++) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    push(0, y);
    push(width - 1, y);
  }

  while (stack.length) {
    const i = stack.pop()!;
    const x = i % width;
    const y = (i / width) | 0;
    const o = i * 4;
    data[o + 3] = 0;

    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }

  return data;
}

/** Browser: canvas flood-fill → PNG with transparency */
export async function removeWhiteBackgroundBrowser(
  file: File,
  threshold = DEFAULT_THRESHOLD
): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") {
    return file;
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image illisible"));
      el.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    floodRemoveWhiteFromRgba(imageData.data, canvas.width, canvas.height, threshold);
    ctx.putImageData(imageData, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/png");
    });
    if (!blob) return file;

    const base = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${base}.png`, { type: "image/png", lastModified: Date.now() });
  } finally {
    URL.revokeObjectURL(url);
  }
}
