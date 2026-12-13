import { searchProducts, getCategories } from "@/lib/queries";
import { ProductCard } from "@/components/store/product-card";

export const metadata = { title: "Boutique" };
export const revalidate = 60;

export default async function ShopPage({
  searchParams,
}: {
  searchParams: { q?: string; category?: string };
}) {
  const [products, categories] = await Promise.all([
    searchProducts(searchParams.q || "", searchParams.category),
    getCategories(),
  ]);
  const roots = categories.filter((c) => !c.parentId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="display text-4xl">Boutique</h1>
      <form className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input
          name="q"
          defaultValue={searchParams.q}
          placeholder="Rechercher un soin, une huile, un rituel…"
          className="h-12 flex-1 rounded-full border bg-card px-5 text-sm"
        />
        <select
          name="category"
          defaultValue={searchParams.category || ""}
          className="h-12 rounded-full border bg-card px-4 text-sm"
        >
          <option value="">Toutes les catégories</option>
          {roots.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <button className="h-12 rounded-full bg-primary px-6 text-sm text-primary-foreground">Filtrer</button>
      </form>
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
      {products.length === 0 && (
        <p className="mt-12 text-center text-muted-foreground">Aucun produit pour cette recherche.</p>
      )}
    </div>
  );
}
