import Link from "next/link";
import { ImageIcon, Tag, Megaphone, Newspaper, Hash } from "lucide-react";
import { getPrisma } from "@/lib/prisma";

export const metadata = { title: "Visuels" };

const sections = [
  {
    href: "/admin/banners",
    label: "Bannières",
    hint: "Hero de la boutique",
    icon: ImageIcon,
    key: "banners" as const,
  },
  {
    href: "/admin/brands",
    label: "Marques",
    hint: "Labels & partenaires",
    icon: Tag,
    key: "brands" as const,
  },
  {
    href: "/admin/hashtags",
    label: "Hashtags",
    hint: "Tags produits & contenus",
    icon: Hash,
    key: "hashtags" as const,
  },
  {
    href: "/admin/promotions",
    label: "Promotions",
    hint: "Offres mises en avant",
    icon: Megaphone,
    key: "promotions" as const,
  },
  {
    href: "/admin/publications",
    label: "Publications",
    hint: "Contenus & actualités",
    icon: Newspaper,
    key: "publications" as const,
  },
];

export default async function ContentHubPage() {
  const [banners, brands, hashtags, promotions, publications] = await Promise.all([
    getPrisma().banner.count(),
    getPrisma().brand.count(),
    getPrisma().hashtag.count(),
    getPrisma().promotion.count(),
    getPrisma().publication.count(),
  ]);
  const counts = { banners, brands, hashtags, promotions, publications };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="display text-3xl">Visuels</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Bannières, marques, hashtags, promotions et publications — images sur Vercel Blob.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {sections.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-secondary"
          >
            <s.icon className="mb-3 h-5 w-5 text-muted-foreground" />
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-medium">{s.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>
              </div>
              <p className="display text-3xl leading-none">{counts[s.key]}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
