const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

export async function fetchRemoteImage(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("URL image invalide");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Protocole non autorisé");
  }
  if (isPrivateHost(parsed.hostname)) {
    throw new Error("Hôte non autorisé");
  }

  const res = await fetch(parsed.toString(), {
    redirect: "follow",
    headers: {
      "User-Agent": "paranour-studio/1.0 (+https://paranour.ma)",
      Accept: "image/*,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Téléchargement impossible (${res.status})`);

  const contentType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (contentType && !ALLOWED_TYPES.has(contentType) && !contentType.startsWith("image/")) {
    throw new Error("Le lien n’est pas une image");
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > 8 * 1024 * 1024) {
    throw new Error("Image trop lourde (max 8 Mo)");
  }
  if (buf.byteLength < 64) {
    throw new Error("Fichier image vide");
  }

  const type =
    contentType && ALLOWED_TYPES.has(contentType)
      ? contentType
      : contentType.startsWith("image/")
        ? contentType
        : "image/jpeg";
  const ext = type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
  const file = new File([buf], `web-${Date.now()}.${ext}`, { type });
  return file;
}
