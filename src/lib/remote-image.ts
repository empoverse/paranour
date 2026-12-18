const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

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

function originOf(url: string | null | undefined) {
  if (!url) return null;
  try {
    return new URL(url).origin + "/";
  } catch {
    return null;
  }
}

function buildAttempts(imageUrl: string, sourceUrl?: string | null) {
  const imageOrigin = originOf(imageUrl);
  const sourceOrigin = originOf(sourceUrl);
  const referers = Array.from(
    new Set(
      [sourceUrl || null, sourceOrigin, imageOrigin, "https://www.google.com/", "https://www.bing.com/"].filter(
        Boolean
      ) as string[]
    )
  );

  const attempts: Array<{ referer?: string; omitReferer?: boolean }> = [
    ...referers.map((referer) => ({ referer })),
    { omitReferer: true },
  ];
  return attempts;
}

async function tryFetch(imageUrl: string, referer?: string) {
  const headers: Record<string, string> = {
    "User-Agent": BROWSER_UA,
    Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
    "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cache-Control": "no-cache",
  };
  if (referer) {
    headers.Referer = referer;
    try {
      headers.Origin = new URL(referer).origin;
    } catch {
      /* ignore */
    }
  }

  return fetch(imageUrl, {
    redirect: "follow",
    headers,
    signal: AbortSignal.timeout(20000),
  });
}

export async function fetchRemoteImage(url: string, sourceUrl?: string | null) {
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

  const imageUrl = parsed.toString();
  const attempts = buildAttempts(imageUrl, sourceUrl);

  let lastStatus = 0;
  let res: Response | null = null;

  for (const attempt of attempts) {
    try {
      const response = await tryFetch(
        imageUrl,
        attempt.omitReferer ? undefined : attempt.referer
      );
      lastStatus = response.status;
      if (response.ok) {
        res = response;
        break;
      }
      // Retry only on hotlink / auth style failures
      if (![401, 403, 429].includes(response.status)) {
        throw new Error(`Téléchargement impossible (${response.status})`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Téléchargement")) {
        throw error;
      }
      // network/timeout → try next strategy
      lastStatus = lastStatus || 0;
    }
  }

  if (!res) {
    throw new Error(
      lastStatus
        ? `Téléchargement impossible (${lastStatus}) — hotlink bloqué, essayez une autre image`
        : "Téléchargement impossible — réseau"
    );
  }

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

  // Reject HTML error pages served as 200
  const head = buf.subarray(0, 32).toString("utf8").toLowerCase();
  if (head.includes("<!doctype") || head.includes("<html")) {
    throw new Error("Le serveur a renvoyé une page HTML au lieu d’une image");
  }

  const type =
    contentType && ALLOWED_TYPES.has(contentType)
      ? contentType
      : contentType.startsWith("image/")
        ? contentType
        : sniffImageType(buf) || "image/jpeg";
  const ext = type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
  const file = new File([buf], `web-${Date.now()}.${ext}`, { type });
  return file;
}

function sniffImageType(buf: Buffer) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (buf.length >= 6 && (buf.toString("ascii", 0, 6) === "GIF87a" || buf.toString("ascii", 0, 6) === "GIF89a")) {
    return "image/gif";
  }
  return null;
}
