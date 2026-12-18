import { getPrisma } from "@/lib/prisma";
import { deletePromotion, savePromotion } from "@/lib/actions/admin";
import { MerchTable } from "@/components/studio/merch-table";

export const metadata = { title: "Promotions" };

export default async function PromotionsPage() {
  const [products, promotions, hashtags] = await Promise.all([
    getPrisma().product.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    getPrisma().promotion.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        product: { select: { name: true } },
        hashtags: { select: { id: true, name: true } },
      },
    }),
    getPrisma().hashtag.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <MerchTable
      title="Promotions"
      rows={promotions}
      products={products}
      hashtags={hashtags}
      enableHashtags
      saveAction={savePromotion}
      deleteAction={deletePromotion}
    />
  );
}
