export type WebImageCandidate = {
  imageUrl: string;
  sourceUrl: string | null;
  title: string | null;
  domain: string | null;
  provider: "gemini" | "openverse" | "wikimedia" | "duckduckgo" | "bing";
  score?: number;
};

export function uniqImages(items: WebImageCandidate[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const url = item.imageUrl.split("?")[0];
    if (!item.imageUrl.startsWith("http")) return false;
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}

/** Keep the product string intact; only drop size noise like "| 400ml" / "473ml" */
export function cleanProductName(query: string) {
  return query
    .replace(/\|\s*/g, " ")
    .replace(/\b\d+([.,]\d+)?\s*(ml|cl|l|g|kg|oz)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeForScore(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function scoreCandidate(item: WebImageCandidate, query: string) {
  const keys = normalizeForScore(cleanProductName(query))
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  if (!keys.length) return 1;
  const hay = normalizeForScore(
    `${item.title || ""} ${item.sourceUrl || ""} ${item.imageUrl} ${item.domain || ""}`
  );
  let hits = 0;
  for (const key of keys) {
    if (hay.includes(key)) hits += 1;
  }
  return hits / keys.length;
}

function softRank(items: WebImageCandidate[], query: string) {
  // Sort by relevance but NEVER drop to empty — any string should still yield results
  return uniqImages(items)
    .map((item) => ({ ...item, score: scoreCandidate(item, query) }))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 12);
}

async function getDuckDuckGoVqd(query: string) {
  const res = await fetch(
    `https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      signal: AbortSignal.timeout(12000),
    }
  );
  const html = await res.text();
  const match =
    html.match(/vqd=["']([^"']+)["']/) ||
    html.match(/vqd":"([^"]+)"/) ||
    html.match(/vqd=([^&"']+)/);
  return match?.[1] || null;
}

/** Bing image search — reliable from serverless (DDG often returns empty there) */
export async function searchBingImages(query: string): Promise<WebImageCandidate[]> {
  const q = cleanProductName(query);
  if (q.length < 2) return [];

  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(q)}&form=HDRSC2&first=1`;
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
      Accept: "text/html,application/xhtml+xml",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return [];

  const html = await res.text();
  const items: WebImageCandidate[] = [];
  const seen = new Set<string>();

  const push = (imageUrl: string, sourceUrl?: string, title?: string) => {
    const clean = imageUrl.replace(/\\u0026/g, "&").replace(/\\\//g, "/");
    if (!clean.startsWith("http")) return;
    if (/\.(svg)(\?|$)/i.test(clean)) return;
    const key = clean.split("?")[0];
    if (seen.has(key)) return;
    seen.add(key);
    let domain: string | null = null;
    try {
      domain = new URL(sourceUrl || clean).hostname.replace(/^www\./, "");
    } catch {
      domain = "bing.com";
    }
    items.push({
      imageUrl: clean,
      sourceUrl: sourceUrl || null,
      title: title || null,
      domain,
      provider: "bing",
    });
  };

  const collect = (pattern: RegExp, map: (m: RegExpExecArray) => void) => {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(html)) !== null) {
      map(m);
    }
  };

  // Modern Bing JSON blobs in the page
  collect(/"murl"\s*:\s*"([^"]+)"/g, (m) => {
    push(m[1].replace(/\\u002f/gi, "/").replace(/\\+/g, ""));
  });
  // HTML-encoded fallback
  collect(/murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g, (m) => {
    push(m[1]);
  });
  // Pair with source page when present
  collect(
    /"murl"\s*:\s*"([^"]+)"[^}]*?"purl"\s*:\s*"([^"]*)"[^}]*?"t"\s*:\s*"([^"]*)"/g,
    (m) => {
      push(
        m[1].replace(/\\u002f/gi, "/").replace(/\\+/g, ""),
        m[2].replace(/\\u002f/gi, "/").replace(/\\+/g, "") || undefined,
        m[3].replace(/\\u0027/gi, "'").replace(/\\"/g, '"') || undefined
      );
    }
  );

  return softRank(items, q);
}

/** Google-like image results for any product string */
export async function searchDuckDuckGoImages(query: string): Promise<WebImageCandidate[]> {
  const q = cleanProductName(query);
  if (q.length < 2) return [];

  const vqd = await getDuckDuckGoVqd(q);
  if (!vqd) return [];

  const api = new URL("https://duckduckgo.com/i.js");
  api.searchParams.set("l", "fr-fr");
  api.searchParams.set("o", "json");
  api.searchParams.set("q", q);
  api.searchParams.set("vqd", vqd);
  api.searchParams.set("f", ",,,,");
  api.searchParams.set("p", "1");

  const res = await fetch(api, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Referer: "https://duckduckgo.com/",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    results?: Array<{
      image?: string;
      thumbnail?: string;
      url?: string;
      title?: string;
      source?: string;
    }>;
  };

  return softRank(
    (data.results || [])
      .map((r) => ({
        imageUrl: String(r.image || r.thumbnail || ""),
        sourceUrl: r.url || null,
        title: r.title || null,
        domain: r.source || null,
        provider: "duckduckgo" as const,
      }))
      .filter((r) => r.imageUrl.startsWith("http")),
    q
  );
}

export async function searchOpenverse(query: string): Promise<WebImageCandidate[]> {
  const q = cleanProductName(query);
  const url = new URL("https://api.openverse.org/v1/images/");
  url.searchParams.set("q", q);
  url.searchParams.set("page_size", "12");

  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "paranour-studio/1.0 (admin product assist)",
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    results?: Array<{
      url?: string;
      thumbnail?: string;
      foreign_landing_url?: string;
      title?: string;
      source?: string;
    }>;
  };

  return softRank(
    (data.results || [])
      .map((r) => ({
        imageUrl: String(r.url || r.thumbnail || ""),
        sourceUrl: r.foreign_landing_url || null,
        title: r.title || null,
        domain: r.source || null,
        provider: "openverse" as const,
      }))
      .filter((r) => r.imageUrl.startsWith("http")),
    q
  );
}

export async function searchWikimedia(query: string): Promise<WebImageCandidate[]> {
  const q = cleanProductName(query);
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("origin", "*");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrsearch", `${q} filetype:bitmap`);
  url.searchParams.set("gsrlimit", "8");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|mime");
  url.searchParams.set("iiurlwidth", "800");

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          imageinfo?: Array<{
            url?: string;
            thumburl?: string;
            descriptionurl?: string;
            mime?: string;
          }>;
        }
      >;
    };
  };

  const pages = Object.values(data.query?.pages || {});
  const items: WebImageCandidate[] = [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const imageUrl = String(info?.thumburl || info?.url || "");
    const mime = info?.mime || "";
    if (!imageUrl.startsWith("http")) continue;
    if (mime && !mime.startsWith("image/")) continue;
    items.push({
      imageUrl,
      sourceUrl: info?.descriptionurl || null,
      title: page.title?.replace(/^File:/, "") || null,
      domain: "commons.wikimedia.org",
      provider: "wikimedia",
    });
  }
  return softRank(items, q);
}

export function extractGeminiImages(payload: unknown): WebImageCandidate[] {
  const out: WebImageCandidate[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const obj = node as Record<string, unknown>;

    if (obj.sourceType === "url" && typeof obj.url === "string" && obj.url.startsWith("http")) {
      const url = obj.url;
      if (/\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url) || /\/images?\//i.test(url)) {
        out.push({
          imageUrl: url,
          sourceUrl: url,
          title: typeof obj.title === "string" ? obj.title : null,
          domain: null,
          provider: "gemini",
        });
      }
    }

    const image =
      (obj.image as Record<string, unknown> | undefined) ||
      (obj.imageUri || obj.sourceUri ? obj : undefined);
    if (image && typeof image === "object") {
      const imageUrl = String(
        (image as { imageUri?: string; imageUrl?: string; uri?: string; url?: string }).imageUri ||
          (image as { imageUrl?: string }).imageUrl ||
          (image as { url?: string }).url ||
          (image as { uri?: string }).uri ||
          ""
      );
      if (imageUrl.startsWith("http")) {
        out.push({
          imageUrl,
          sourceUrl:
            String(
              (image as { sourceUri?: string; sourceUrl?: string }).sourceUri ||
                (image as { sourceUrl?: string }).sourceUrl ||
                ""
            ) || null,
          title: String((image as { title?: string }).title || "") || null,
          domain: String((image as { domain?: string }).domain || "") || null,
          provider: "gemini",
        });
      }
    }

    Object.values(obj).forEach(walk);
  };
  walk(payload);
  return uniqImages(out);
}

/** Same format as Google Images UI: q="product name"&udm=2 */
export function googleImagesSearchUrl(productName: string) {
  const cleaned = cleanProductName(productName);
  return `https://www.google.com/search?udm=2&q=${encodeURIComponent(`"${cleaned}"`)}`;
}
