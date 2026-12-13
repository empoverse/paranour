import Image from "next/image";
import Link from "next/link";
import { formatDh, unitPrice } from "@/lib/money";
import { AddToCart } from "./add-to-cart";

type ProductCardProps = {
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    discount?: number | null;
    image?: string | null;
    stock: number;
    isNew?: boolean;
    images?: { url: string }[];
  };
};

export function ProductCard({ product, priority }: ProductCardProps & { priority?: boolean }) {
  const img = product.images?.[0]?.url || product.image;
  const now = unitPrice(product.price, product.discount);
  const onSale = (product.discount ?? 0) > 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/shop/${product.slug}`} className="relative aspect-[4/5] bg-muted">
        {img ? (
          <Image
            src={img}
            alt={product.name}
            fill
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            priority={priority}
            loading={priority ? "eager" : "lazy"}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">paranour</div>
        )}
        {product.isNew && (
          <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground">
            Nouveau
          </span>
        )}
        {onSale && (
          <span className="absolute right-3 top-3 rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground">
            Offre
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <Link href={`/shop/${product.slug}`} className="display text-lg leading-snug">
          {product.name}
        </Link>
        <div className="mt-auto flex items-end justify-between gap-2">
          <div>
            <p className="text-base font-semibold">{formatDh(now)}</p>
            {onSale && (
              <p className="text-xs text-muted-foreground line-through">{formatDh(product.price)}</p>
            )}
          </div>
          <AddToCart productId={product.id} disabled={product.stock < 1} />
        </div>
      </div>
    </article>
  );
}
