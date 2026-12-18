import { google } from "@ai-sdk/google";

export { categoryPath } from "@/lib/categories";

export function getGeminiModel(kind: "text" | "image" = "text") {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!key) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY manquant");
  }
  const modelId =
    kind === "image"
      ? process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image"
      : process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  return google(modelId);
}

export function matchByName<T extends { id: string; name: string }>(
  items: T[],
  raw: string | null | undefined
) {
  if (!raw) return null;
  const q = raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
  if (!q) return null;
  const exact = items.find(
    (i) =>
      i.name
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "") === q
  );
  if (exact) return exact.id;
  const partial = items.find((i) => {
    const n = i.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
    return n.includes(q) || q.includes(n);
  });
  return partial?.id ?? null;
}
