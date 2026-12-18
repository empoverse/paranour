import "server-only";
import { del, put } from "@vercel/blob";
import {
  optimizeImageToWebp,
  shouldSkipServerOptimize,
} from "@/lib/image-optimize.server";

const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export async function uploadPublicImage(file: File, folder: string) {
  if (!ALLOWED.has(file.type)) {
    throw new Error("Format d'image non supporté");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Image trop lourde (max 8 Mo)");
  }

  const raw = Buffer.from(await file.arrayBuffer());

  if (shouldSkipServerOptimize(file.type)) {
    const ext = file.name.split(".").pop()?.toLowerCase() || "gif";
    const pathname = `${folder}/${crypto.randomUUID()}.${ext}`;
    const blob = await put(pathname, raw, {
      access: "public",
      addRandomSuffix: false,
      contentType: file.type,
    });
    return blob.url;
  }

  const optimized = await optimizeImageToWebp(raw);
  const pathname = `${folder}/${crypto.randomUUID()}.${optimized.ext}`;
  const blob = await put(pathname, optimized.buffer, {
    access: "public",
    addRandomSuffix: false,
    contentType: optimized.contentType,
  });
  return blob.url;
}

export async function deleteBlob(url: string) {
  if (!url.includes("blob.vercel-storage.com")) return;
  await del(url);
}
