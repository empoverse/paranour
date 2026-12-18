import { getPrisma } from "@/lib/prisma";
import { deleteBanner, saveBanner } from "@/lib/actions/admin";
import { MerchTable } from "@/components/studio/merch-table";

export const metadata = { title: "Bannières" };

export default async function BannersPage() {
  const [products, banners] = await Promise.all([
    getPrisma().product.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    getPrisma().banner.findMany({
      orderBy: { createdAt: "desc" },
      include: { product: { select: { name: true } } },
    }),
  ]);

  return (
    <MerchTable
      title="Bannières"
      rows={banners}
      products={products}
      saveAction={saveBanner}
      deleteAction={deleteBanner}
    />
  );
}
