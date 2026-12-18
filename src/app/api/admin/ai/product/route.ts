import { NextRequest, NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getToken } from "next-auth/jwt";
import { getPrisma } from "@/lib/prisma";
import { getGeminiModel, matchByName } from "@/lib/ai";
import { categoryPath } from "@/lib/categories";
import { isStudioRole } from "@/lib/permissions";
import { STORE } from "@/lib/constants";

const ProductAiSchema = z.object({
  description: z.string().min(40).describe("Description produit boutique, français, 2–4 phrases"),
  sku: z.string().nullable().describe("SKU court optionnel, ex. ZN-ARG-50"),
  categoryId: z
    .string()
    .nullable()
    .describe("ID exact d'une catégorie de la liste (niveau 1, 2 ou 3), ou null si aucune ne convient"),
  categoryName: z
    .string()
    .nullable()
    .describe("Nom de la catégorie choisie (pour contrôle), ou null"),
  brandId: z
    .string()
    .nullable()
    .describe("ID exact d'une marque de la liste si le nom produit l'indique clairement, sinon null"),
  brandName: z
    .string()
    .nullable()
    .describe("Nom de la marque détectée dans le produit, même si absente du catalogue"),
  isNew: z.boolean().describe("true si le produit semble une nouveauté / lancement"),
  isPublished: z.boolean().describe("true si prêt à publier avec une description solide"),
});

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id || !isStudioRole(token.role as string) || token.active === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    hint?: string;
  };
  const name = String(body.name || "").trim();
  if (name.length < 2) {
    return NextResponse.json({ error: "Indiquez un nom de produit" }, { status: 400 });
  }

  const prisma = getPrisma();
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      select: {
        id: true,
        name: true,
        parentId: true,
        children: { select: { id: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.brand.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const allForPath = categories.map(({ id, name: n, parentId }) => ({ id, name: n, parentId }));

  try {
    const { output } = await generateText({
      model: getGeminiModel("text"),
      output: Output.object({ schema: ProductAiSchema }),
      system: `Tu es l'assistant Studio de ${STORE.name}, boutique bien-être à Tétouan, Maroc.
Tu aides à rédiger des fiches produit en français, ton premium et concret.
Règles strictes:
- Ne propose JAMAIS de prix ni de stock.
- Détecte la catégorie la plus pertinente parmi TOUTES les catégories listées (niveau 1, 2 ou 3 ; categoryId = id exact). Préfère le niveau le plus précis possible.
- Détecte la marque si le nom produit ou le contexte l'indique clairement.
  - Si la marque existe dans la liste: brandId = id exact.
  - Sinon brandId = null mais brandName = nom détecté.
- Si aucune catégorie/marque n'est claire: mets null (ne force pas).
- Description e-commerce utile: bienfaits, usage, texture/origine si pertinent.
- SKU optionnel, court, ASCII majuscules.`,
      prompt: `Produit: ${name}
${body.hint ? `Consignes admin: ${body.hint}` : ""}

Catégories (id | chemin):
${
  categories
    .map((c) => `- ${c.id} | ${categoryPath(allForPath, c.id)}`)
    .join("\n") || "(aucune)"
}

Marques catalogue (id | nom):
${brands.map((b) => `- ${b.id} | ${b.name}`).join("\n") || "(aucune)"}

Remplis description, sku, categoryId, categoryName, brandId, brandName, isNew, isPublished.`,
    });

    if (!output) {
      return NextResponse.json({ error: "Réponse IA vide" }, { status: 502 });
    }

    let categoryId =
      output.categoryId && categories.some((c) => c.id === output.categoryId)
        ? output.categoryId
        : null;
    if (!categoryId) {
      categoryId = matchByName(categories, output.categoryName);
    }

    let brandId =
      output.brandId && brands.some((b) => b.id === output.brandId) ? output.brandId : null;
    if (!brandId) {
      brandId = matchByName(brands, output.brandName) || matchByName(brands, name);
    }

    return NextResponse.json({
      description: output.description,
      sku: output.sku,
      categoryId,
      categoryName: categoryId
        ? categoryPath(allForPath, categoryId)
        : output.categoryName,
      brandId,
      brandName: brandId
        ? brands.find((b) => b.id === brandId)?.name || output.brandName
        : output.brandName,
      isNew: output.isNew,
      isPublished: output.isPublished,
    });
  } catch (error) {
    console.error("ai/product", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Impossible de générer les détails produit",
      },
      { status: 500 }
    );
  }
}
