import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { getToken } from "next-auth/jwt";
import { getGeminiModel } from "@/lib/ai";
import { isStudioRole } from "@/lib/permissions";
import {
  buildImageSearchQueries,
  buildImageSearchReport,
  cleanProductName,
  extractGeminiImages,
  rankImages,
  searchBingImages,
  searchDuckDuckGoImages,
  searchOpenverse,
  searchWikimedia,
  uniqImages,
  type WebImageCandidate,
} from "@/lib/web-images";

async function searchGeminiImages(query: string): Promise<WebImageCandidate[]> {
  const result = await generateText({
    model: getGeminiModel("text"),
    tools: {
      google_search: google.tools.googleSearch({
        searchTypes: { imageSearch: {}, webSearch: {} },
      }),
    },
    prompt: `Find retail product photos (packshot / bottle / packaging on white or clean background) for this exact product:
${query}

Only return images that clearly show THIS product. Ignore slides, diagrams, logos alone, and unrelated stock photos.`,
  });

  const fromMeta = extractGeminiImages({
    sources: result.sources,
    providerMetadata: result.providerMetadata,
    steps: result.steps,
  });

  const fromText = Array.from((result.text || "").matchAll(/https?:\/\/[^\s)\]"'<>]+/gi))
    .map((m) => m[0].replace(/[.,;]+$/, ""))
    .filter((url) => /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url) || /\/image/i.test(url))
    .map((imageUrl) => ({
      imageUrl,
      sourceUrl: null as string | null,
      title: null as string | null,
      domain: null as string | null,
      provider: "gemini" as const,
    }));

  return uniqImages([...fromMeta, ...fromText]);
}

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id || !isStudioRole(token.role as string) || token.active === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { name?: string; query?: string };
  const cleaned = cleanProductName(String(body.query || body.name || "").trim());
  if (cleaned.length < 2) {
    return NextResponse.json({ error: "Indiquez un nom de produit" }, { status: 400 });
  }

  const queries = buildImageSearchQueries(cleaned);
  const primary = queries[0] || cleaned;
  const warnings: string[] = [];

  // Commerce-first providers with product-oriented query
  const [bing, ddg] = await Promise.all([
    searchBingImages(primary).catch(() => {
      warnings.push("Bing indisponible");
      return [] as WebImageCandidate[];
    }),
    searchDuckDuckGoImages(primary).catch(() => {
      warnings.push("DuckDuckGo indisponible");
      return [] as WebImageCandidate[];
    }),
  ]);

  let raw = uniqImages([...bing, ...ddg]);

  // Fallback query without quotes if thin results
  if (raw.length < 6 && queries[2] && queries[2] !== primary) {
    const [bing2, ddg2] = await Promise.all([
      searchBingImages(queries[2]).catch(() => [] as WebImageCandidate[]),
      searchDuckDuckGoImages(queries[2]).catch(() => [] as WebImageCandidate[]),
    ]);
    raw = uniqImages([...raw, ...bing2, ...ddg2]);
  }

  // CC sources only as last resort filler (often off-topic for cosmetics)
  if (raw.length < 4) {
    const [openverse, wiki] = await Promise.all([
      searchOpenverse(cleaned).catch(() => [] as WebImageCandidate[]),
      searchWikimedia(cleaned).catch(() => [] as WebImageCandidate[]),
    ]);
    raw = uniqImages([...raw, ...openverse, ...wiki]);
    if (openverse.length || wiki.length) {
      warnings.push("Sources libres ajoutées (vérifiez la pertinence)");
    }
  }

  let ranked = rankImages(raw, cleaned, { minScore: 0.28, limit: 12 });

  if (ranked.kept.length < 4) {
    try {
      const gemini = await searchGeminiImages(cleaned);
      ranked = rankImages(uniqImages([...ranked.kept, ...gemini, ...raw]), cleaned, {
        minScore: 0.22,
        limit: 12,
      });
    } catch {
      warnings.push("Gemini indisponible (quota)");
    }
  }

  // Still thin → soften threshold once
  if (ranked.kept.length < 3) {
    ranked = rankImages(raw, cleaned, { minScore: 0.12, limit: 12 });
    if (ranked.kept.length) {
      warnings.push("Pertinence faible — vérifiez chaque image");
    }
  }

  const report = buildImageSearchReport(cleaned, primary, ranked.kept, {
    totalRaw: raw.length,
    totalFiltered: ranked.filteredCount,
    warnings,
  });

  if (report.quality === "low") {
    warnings.push("Résultats peu pertinents — préférez Google Images si besoin");
  }

  return NextResponse.json({
    query: cleaned,
    searchQuery: primary,
    images: ranked.kept,
    report: { ...report, warnings },
    warnings,
    note:
      ranked.kept.length > 0
        ? "Vérifiez les droits d’usage. Attribution source obligatoire pour les images web."
        : undefined,
  });
}
