export type WebImageCandidate = {
  imageUrl: string;
  sourceUrl: string | null;
  title: string | null;
  domain: string | null;
  provider: "gemini" | "openverse" | "wikimedia" | "duckduckgo" | "bing";
  score?: number;
};

export type ImageSearchReport = {
  query: string;
  cleanedQuery: string;
  searchQuery: string;
  totalRaw: number;
  totalKept: number;
  totalFiltered: number;
  byProvider: Record<string, number>;
  avgScore: number | null;
  quality: "high" | "medium" | "low" | "empty";
  warnings: string[];
};

const JUNK_DOMAIN_RE =
  /slideserve|slideshare|scribd|quizlet|brainly|chegg|coursehero|studocu|prezi|speakerdeck|issuu|academia\.edu|researchgate|gettyimages\.com\/detail\/illustration|istockphoto\.com\/illustrations|shutterstock\.com\/image-vector|wikimedia\.org\/wikipedia\/commons\/thumb\/.*\.svg/i;

const PROVIDER_WEIGHT: Record<WebImageCandidate["provider"], number> = {
  bing: 0.12,
  duckduckgo: 0.1,
  gemini: 0.08,
  openverse: -0.05,
  wikimedia: -0.08,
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
    .replace(/\b\d+([.,]\d+)?\s*(ml|cl|l|g|kg|oz|mg)\b/gi, " ")
    .replace(/\b(pack|lot)\s*(de\s*)?\d+\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Queries tuned for packshots / retail product photos */
export function buildImageSearchQueries(raw: string) {
  const cleaned = cleanProductName(raw);
  if (cleaned.length < 2) return [];
  return [
    `"${cleaned}" product packaging`,
    `${cleaned} flacon produit`,
    cleaned,
  ];
}

function normalizeForScore(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function queryTokens(query: string) {
  const stop = new Set([
    "the",
    "and",
    "pour",
    "avec",
    "sans",
    "des",
    "les",
    "une",
    "aux",
    "sur",
    "par",
    "gel",
    "eau",
    "soin",
    "care",
    "new",
    "pack",
  ]);
  return normalizeForScore(cleanProductName(query))
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !stop.has(w));
}

function isJunkDomain(domain: string | null, url: string) {
  const hay = `${domain || ""} ${url}`;
  return JUNK_DOMAIN_RE.test(hay);
}

function scoreCandidate(item: WebImageCandidate, query: string) {
  const keys = queryTokens(query);
  if (!keys.length) return 0.2;

  const hay = normalizeForScore(
    `${item.title || ""} ${item.sourceUrl || ""} ${item.imageUrl} ${item.domain || ""}`
  );

  let hits = 0;
  let strongHits = 0;
  for (const key of keys) {
    if (hay.includes(key)) {
      hits += 1;
      if (key.length >= 5) strongHits += 1;
    }
  }

  let score = hits / keys.length;
  score += PROVIDER_WEIGHT[item.provider] || 0;

  // Brand-like first token (often "laroche", "cerave", "avene") must match for good score
  const brand = keys[0];
  if (brand && brand.length >= 4 && !hay.includes(brand)) {
    score -= 0.45;
  } else if (brand && hay.includes(brand)) {
    score += 0.15;
  }

  if (strongHits >= 2) score += 0.1;
  if (isJunkDomain(item.domain, item.imageUrl)) score -= 0.8;
  if (/\.(svg)(\?|$)/i.test(item.imageUrl)) score -= 0.5;

  return Math.max(0, Math.min(1, score));
}

function domainOf(url: string, fallback?: string | null) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return fallback || null;
  }
}

export function rankImages(
  items: WebImageCandidate[],
  query: string,
  opts?: { minScore?: number; limit?: number }
) {
  const minScore = opts?.minScore ?? 0.28;
  const limit = opts?.limit ?? 12;

  const scored = uniqImages(items)
    .filter((item) => !isJunkDomain(item.domain, item.imageUrl))
    .filter((item) => !/\.(svg)(\?|$)/i.test(item.imageUrl))
    .map((item) => ({
      ...item,
      domain: item.domain || domainOf(item.imageUrl),
      score: scoreCandidate(item, query),
    }))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  const filteredOut = scored.filter((i) => (i.score ?? 0) < minScore);
  let kept = scored.filter((i) => (i.score ?? 0) >= minScore);

  // If everything was too strict, keep top soft matches (still sorted)
  if (!kept.length && scored.length) {
    kept = scored.filter((i) => (i.score ?? 0) >= 0.12).slice(0, limit);
  }
  if (!kept.length) kept = scored.slice(0, Math.min(4, limit));

  return {
    kept: kept.slice(0, limit),
    filteredCount: filteredOut.length + Math.max(0, scored.length - kept.length),
    rawCount: scored.length + (items.length - uniqImages(items).length),
  };
}

/** @deprecated use rankImages — kept for callers expecting array */
function softRank(items: WebImageCandidate[], query: string) {
  return rankImages(items, query).kept;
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

  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(q)}&qft=+filterui:photo-photo&form=HDRSC2&first=1`;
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
    items.push({
      imageUrl: clean,
      sourceUrl: sourceUrl || null,
      title: title || null,
      domain: domainOf(sourceUrl || clean, "bing.com"),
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
  collect(/"murl"\s*:\s*"([^"]+)"/g, (m) => {
    push(m[1].replace(/\\u002f/gi, "/").replace(/\\+/g, ""));
  });
  collect(/murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g, (m) => {
    push(m[1]);
  });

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
        domain: r.source || domainOf(r.url || r.image || ""),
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
  url.searchParams.set("page_size", "8");
  url.searchParams.set("category", "photograph");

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
  url.searchParams.set("gsrlimit", "6");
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
          domain: domainOf(url),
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
          domain: String((image as { domain?: string }).domain || "") || domainOf(imageUrl),
          provider: "gemini",
        });
      }
    }

    Object.values(obj).forEach(walk);
  };
  walk(payload);
  return uniqImages(out);
}

export function buildImageSearchReport(
  cleanedQuery: string,
  searchQuery: string,
  images: WebImageCandidate[],
  extras?: { totalRaw?: number; totalFiltered?: number; warnings?: string[] }
): ImageSearchReport {
  const byProvider: Record<string, number> = {};
  for (const img of images) {
    byProvider[img.provider] = (byProvider[img.provider] || 0) + 1;
  }
  const scores = images.map((i) => i.score ?? 0);
  const avgScore = scores.length
    ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
    : null;

  let quality: ImageSearchReport["quality"] = "empty";
  if (images.length) {
    if ((avgScore ?? 0) >= 0.55) quality = "high";
    else if ((avgScore ?? 0) >= 0.35) quality = "medium";
    else quality = "low";
  }

  return {
    query: cleanedQuery,
    cleanedQuery,
    searchQuery,
    totalRaw: extras?.totalRaw ?? images.length,
    totalKept: images.length,
    totalFiltered: extras?.totalFiltered ?? 0,
    byProvider,
    avgScore,
    quality,
    warnings: extras?.warnings ?? [],
  };
}

/** Same format as Google Images UI: q="product name"&udm=2 */
export function googleImagesSearchUrl(productName: string) {
  const cleaned = cleanProductName(productName);
  return `https://www.google.com/search?udm=2&tbm=isch&q=${encodeURIComponent(`"${cleaned}" product`)}`;
}
