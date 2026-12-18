import { removeWhiteBackgroundBrowser } from "@/lib/remove-white-bg";

/** Longest edge — enough for product/hero, avoids huge uploads */
const MAX_EDGE = 2000;
/** High visual quality WebP (0–1). Prefer size savings over JPEG/PNG, not aggressive crush. */
const WEBP_QUALITY = 0.92;

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible"));
    };
    img.src = url;
  });
}

function canvasToWebp(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/webp", WEBP_QUALITY);
  });
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/png");
  });
}

/**
 * Resize + encode to WebP (keeps alpha when present).
 * GIF / SVG are left untouched.
 */
export async function optimizeImageFile(
  file: File,
  options?: { removeWhiteBg?: boolean }
): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") {
    return file;
  }

  let working = file;
  if (options?.removeWhiteBg) {
    working = await removeWhiteBackgroundBrowser(working);
  }

  const img = await loadImage(working);
  const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return working;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let out = await canvasToWebp(canvas);
  // Rare browsers without WebP encode → PNG fallback (still lossless-ish for cutouts)
  if (!out) out = await canvasToPng(canvas);
  if (!out) return working;

  const ext = out.type === "image/webp" ? "webp" : "png";
  const base = working.name.replace(/\.[^.]+$/, "") || "image";
  return new File([out], `${base}.${ext}`, { type: out.type, lastModified: Date.now() });
}

export async function optimizeImageFiles(
  files: File[],
  options?: { removeWhiteBg?: boolean }
) {
  return Promise.all(files.map((file) => optimizeImageFile(file, options)));
}
