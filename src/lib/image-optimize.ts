import { removeWhiteBackgroundBrowser } from "@/lib/remove-white-bg";

const MAX_EDGE = 1600;
const QUALITY = 0.82;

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

  const hasAlpha = options?.removeWhiteBg || working.type === "image/png";
  const blob = await new Promise<Blob | null>((resolve) => {
    if (hasAlpha) {
      canvas.toBlob((b) => resolve(b), "image/png");
      return;
    }
    canvas.toBlob((b) => resolve(b), "image/webp", QUALITY);
  });

  const out =
    blob ||
    (await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), hasAlpha ? "image/png" : "image/jpeg", QUALITY);
    }));

  if (!out) return working;
  if (!options?.removeWhiteBg && out.size >= working.size && scale === 1) return working;

  const ext = out.type === "image/png" ? "png" : out.type === "image/webp" ? "webp" : "jpg";
  const base = working.name.replace(/\.[^.]+$/, "") || "image";
  return new File([out], `${base}.${ext}`, { type: out.type, lastModified: Date.now() });
}

export async function optimizeImageFiles(
  files: File[],
  options?: { removeWhiteBg?: boolean }
) {
  return Promise.all(files.map((file) => optimizeImageFile(file, options)));
}
