import { searchProducts } from "@/lib/queries";
import { ProductCard } from "@/components/store/product-card";

export const metadata = { title: "Recherche" };
export const revalidate = 60;

export default async function AiSearchPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q || "").trim();
  const matches = await searchProducts(q);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="display text-4xl">Recherche</h1>
      <form className="mt-6">
        <input
          name="q"
          defaultValue={searchParams.q}
          placeholder="Huile d'argan, rituel visage…"
          className="h-12 w-full rounded-full border bg-card px-5"
        />
      </form>
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {matches.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
      {matches.length === 0 && (
        <p className="mt-8 text-muted-foreground">Aucun résultat pour cette recherche.</p>
      )}
    </div>
  );
}
