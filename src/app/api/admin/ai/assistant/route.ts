import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { getToken } from "next-auth/jwt";
import { getGeminiModel } from "@/lib/ai";
import { STORE } from "@/lib/constants";
import { isStudioRole } from "@/lib/permissions";

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id || !isStudioRole(token.role as string) || token.active === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { message?: string };
  const message = String(body.message || "").trim();
  if (message.length < 2) {
    return NextResponse.json({ error: "Message vide" }, { status: 400 });
  }

  try {
    const { text } = await generateText({
      model: getGeminiModel(),
      system: `Tu es l'assistant admin de ${STORE.name} (Studio).
Réponds en français, concis et actionnable.
Tu aides sur catalogue, fiches produit, commandes COD, merchandising, et bonnes pratiques e-com Maroc.
Si on te demande de remplir une fiche produit: explique de saisir le nom puis d'utiliser « Compléter avec l'IA » sur le formulaire produit.
Ne invente pas de prix ni de stock; l'admin les saisit toujours manuellement.`,
      prompt: message,
    });

    return NextResponse.json({ reply: text });
  } catch (error) {
    console.error("ai/assistant", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Assistant indisponible",
      },
      { status: 500 }
    );
  }
}
