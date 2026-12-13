import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { getToken } from "next-auth/jwt";
import { getGeminiModel } from "@/lib/ai";
import {
  cleanProductName,
  extractGeminiImages,
  searchDuckDuckGoImages,
  searchOpenverse,
  uniqImages,
  type WebImageCandidate,
} from "@/lib/web-images";

async function searchGeminiImages(query: string): Promise<WebImageCandidate[]> {
  const attempts: Array<{ kind: "image" | "text"; imageSearch: boolean }> = [
    { kind: "image", imageSearch: true },
    { kind: "text", imageSearch: true },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      const result = await generateText({
        model: getGeminiModel(attempt.kind),
        tools: {
          google_search: google.tools.googleSearch(
            attempt.imageSearch
              ? { searchTypes: { imageSearch: {}, webSearch: {} } }
              : {}
          ),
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

      const images = uniqImages([...fromMeta, ...fromText]);
      if (images.length) return images;
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError) throw lastError;
  return [];
}

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id || token.role !== "admin" || token.active === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { name?: string; query?: string };
  // Pass the product name almost as typed — only strip volume noise
  const query = cleanProductName(String(body.query || body.name || "").trim());
  if (query.length < 2) {
    return NextResponse.json({ error: "Indiquez un nom de produit" }, { status: 400 });
  }

  const warnings: string[] = [];
  let images: WebImageCandidate[] = [];

  // 1) DuckDuckGo first — works like Google Images for any product string
  try {
    images = await searchDuckDuckGoImages(query);
  } catch {
    warnings.push("DuckDuckGo indisponible");
  }

  // 2) Gemini when quota allows
  if (images.length < 8) {
    try {
      const gemini = await searchGeminiImages(query);
      images = uniqImages([...gemini, ...images]);
    } catch {
      warnings.push("Gemini indisponible (quota)");
    }
  }

  // 3) Light Openverse fill if still thin
  if (images.length < 4) {
    try {
      const openverse = await searchOpenverse(query);
      images = uniqImages([...images, ...openverse]);
    } catch {
      /* optional */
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
