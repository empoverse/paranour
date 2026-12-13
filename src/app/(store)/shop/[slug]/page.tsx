import Image from "next/image";
import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/queries";
import { formatDh, unitPrice } from "@/lib/money";
import { AddToCart } from "@/components/store/add-to-cart";
import { STORE } from "@/lib/constants";

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const product = await getProductBySlug(params.slug);
  if (!product) return { title: "Produit" };
  return { title: product.name, description: product.description.slice(0, 160) };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProductBySlug(params.slug);
  if (!product || !product.isPublished) notFound();
  const now = unitPrice(product.price, product.discount);
  const gallery = product.images.length
    ? product.images.map((i) => i.url)
    : product.image
      ? [product.image]
      : [];

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-2">
      <div className="space-y-3">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-muted">
          {gallery[0] && (
            <Image src={gallery[0]} alt={product.name} fill className="object-cover" priority sizes="50vw" />
          )}
        </div>
        {gallery.length > 1 && (
          <div className="grid grid-cols-4 gap-2">
            {gallery.slice(1, 5).map((url) => (
              <div key={url} className="relative aspect-square overflow-hidden rounded-xl bg-muted">
                <Image src={url} alt="" fill className="object-cover" sizes="15vw" />
              </div>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="text-sm text-muted-foreground">{product.category.name}</p>
        <h1 className="display mt-2 text-4xl">{product.name}</h1>
        <div className="mt-4 flex items-baseline gap-3">
          <p className="text-2xl font-semibold">{formatDh(now)}</p>
          {(product.discount ?? 0) > 0 && (
            <p className="text-muted-foreground line-through">{formatDh(product.price)}</p>
          )}
        </div>
        <p className="mt-6 whitespace-pre-wrap text-muted-foreground">{product.description}</p>
        <p className="mt-4 text-sm">{product.stock > 0 ? `${product.stock} en stock` : "Rupture"}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <AddToCart productId={product.id} disabled={product.stock < 1} label="Ajouter au panier" />
          <a
            className="inline-flex h-9 items-center justify-center rounded-md border px-4 text-sm"
            href={`${STORE.whatsapp}?text=${encodeURIComponent(`Bonjour ${STORE.name}, je souhaite ${product.name}`)}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
