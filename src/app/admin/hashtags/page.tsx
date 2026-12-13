import { getPrisma } from "@/lib/prisma";
import { HashtagsTable } from "@/components/studio/hashtags-table";

export const metadata = { title: "Hashtags" };

export default async function HashtagsPage() {
  const hashtags = await getPrisma().hashtag.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { products: true, promotions: true, publications: true } },
    },
  });
  return <HashtagsTable hashtags={hashtags} />;
}
