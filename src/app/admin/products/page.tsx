import { getPrisma } from "@/lib/prisma";
import { ProductsTable } from "@/components/studio/products-table";

export const metadata = { title: "Produits" };

export default async function AdminProducts() {
  const prisma = getPrisma();
  const [products, categories, brands, hashtags] = await Promise.all([
    prisma.product.findMany({
      include: {
        category: true,
        images: { orderBy: { id: "asc" } },
        hashtags: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.category.findMany({
      include: { children: true },
      orderBy: [{ level: "asc" }, { name: "asc" }],
    }),
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
    prisma.hashtag.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <ProductsTable
      products={products.map((p) => ({
        ...p,
        images: p.images.map((img) => ({ id: img.id, url: img.url })),
      }))}
      categories={categories}
      brands={brands}
      hashtags={hashtags}
    />
  );
}
