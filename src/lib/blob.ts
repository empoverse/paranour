import { del, put } from "@vercel/blob";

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

  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const pathname = `${folder}/${crypto.randomUUID()}.${ext}`;
  const blob = await put(pathname, file, {
    access: "public",
    addRandomSuffix: false,
  });
  return blob.url;
}

export async function deleteBlob(url: string) {
  if (!url.includes("blob.vercel-storage.com")) return;
  await del(url);
}
