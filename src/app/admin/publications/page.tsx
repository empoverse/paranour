import { getPrisma } from "@/lib/prisma";
import { deletePublication, savePublication } from "@/lib/actions/admin";
import { MerchTable } from "@/components/studio/merch-table";

export const metadata = { title: "Publications" };

export default async function PublicationsPage() {
  const [products, publications, hashtags] = await Promise.all([
    getPrisma().product.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    getPrisma().publication.findMany({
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
      title="Publications"
      rows={publications}
      products={products}
      hashtags={hashtags}
      enableHashtags
      saveAction={savePublication}
      deleteAction={deletePublication}
    />
  );
}
