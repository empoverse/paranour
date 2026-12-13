import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { getToken } from "next-auth/jwt";
import { getGeminiModel } from "@/lib/ai";
import {
  cleanProductName,
  extractGeminiImages,
  searchBingImages,
  searchDuckDuckGoImages,
  searchOpenverse,
  searchWikimedia,
  uniqImages,
  type WebImageCandidate,
} from "@/lib/web-images";

async function searchGeminiImages(query: string): Promise<WebImageCandidate[]> {
  // Text model only — image models don't support google_search grounding
  const result = await generateText({
    model: getGeminiModel("text"),
    tools: {
      google_search: google.tools.googleSearch({
        searchTypes: { imageSearch: {}, webSearch: {} },
      }),
    },
    prompt: `Find product photos for this exact product name (packshot / bottle / packaging):
${query}

Return image results for this product only.`,
  });

  const fromMeta = extractGeminiImages({
    sources: result.sources,
    providerMetadata: result.providerMetadata,
    steps: result.steps,
  });

  const fromText = Array.from(
    (result.text || "").matchAll(/https?:\/\/[^\s)\]"'<>]+/gi)
  )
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
  if (!token?.id || token.role !== "admin" || token.active === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { name?: string; query?: string };
  const query = cleanProductName(String(body.query || body.name || "").trim());
  if (query.length < 2) {
    return NextResponse.json({ error: "Indiquez un nom de produit" }, { status: 400 });
  }

  const warnings: string[] = [];

  // Run providers in parallel — Bing first-class (works on Vercel; DDG often empty)
  const [bing, ddg, openverse, wiki] = await Promise.all([
    searchBingImages(query).catch(() => {
      warnings.push("Bing indisponible");
      return [] as WebImageCandidate[];
    }),
    searchDuckDuckGoImages(query).catch(() => {
      warnings.push("DuckDuckGo indisponible");
      return [] as WebImageCandidate[];
    }),
    searchOpenverse(query).catch(() => [] as WebImageCandidate[]),
    searchWikimedia(query).catch(() => [] as WebImageCandidate[]),
  ]);

  let images = uniqImages([...bing, ...ddg, ...openverse, ...wiki]);

  if (images.length < 8) {
    try {
      const gemini = await searchGeminiImages(query);
      images = uniqImages([...images, ...gemini]);
    } catch {
      warnings.push("Gemini indisponible (quota)");
    }
  }

  return NextResponse.json({
    query,
    images: images.slice(0, 12),
    warnings,
    note:
      images.length > 0
        ? "Vérifiez les droits d’usage. Attribution source obligatoire pour les images web."
        : undefined,
  });
}
