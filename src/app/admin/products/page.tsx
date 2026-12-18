import { getPrisma } from "@/lib/prisma";
import { AdminProductsGrid } from "@/components/studio/admin-products-grid";

export const metadata = { title: "Produits" };

export default async function AdminProducts() {
  const prisma = getPrisma();
  const [products, categories, brands, hashtags] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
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
    <AdminProductsGrid
      products={products.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        description: p.description,
        price: Number(p.price),
        discount: p.discount == null ? null : Number(p.discount),
        stock: p.stock,
        sku: p.sku,
        categoryId: p.categoryId,
        brandId: p.brandId,
        isNew: p.isNew,
        isPublished: p.isPublished,
        image: p.image,
        category: { name: p.category.name },
        images: p.images.map((img) => ({ id: img.id, url: img.url })),
        hashtags: p.hashtags.map((h) => ({ id: h.id, name: h.name })),
      }))}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        parentId: c.parentId,
        level: c.level,
        children: c.children.map((ch) => ({ id: ch.id })),
      }))}
      brands={brands.map((b) => ({ id: b.id, name: b.name }))}
      hashtags={hashtags}
    />
  );
}
