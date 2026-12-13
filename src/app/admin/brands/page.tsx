import { getPrisma } from "@/lib/prisma";
import { BrandsTable } from "@/components/studio/brands-table";

export const metadata = { title: "Marques" };

export default async function BrandsPage() {
  const brands = await getPrisma().brand.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return <BrandsTable brands={brands} />;
}
