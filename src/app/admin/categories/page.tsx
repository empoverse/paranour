import { getPrisma } from "@/lib/prisma";
import { CategoriesTable } from "@/components/studio/categories-table";

export const metadata = { title: "Catégories" };

export default async function CategoriesPage() {
  const categories = await getPrisma().category.findMany({
    orderBy: [{ level: "asc" }, { name: "asc" }],
  });
  return <CategoriesTable categories={categories} />;
}
