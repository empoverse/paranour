import Image from "next/image";
import Link from "next/link";
import { readCart } from "@/lib/cart";
import { getPrisma } from "@/lib/prisma";
import { formatDh, unitPrice } from "@/lib/money";
import { CartQty } from "@/components/store/cart-qty";

export const metadata = { title: "Panier" };

export default async function CartPage() {
  const lines = await readCart();
  const products = lines.length
    ? await getPrisma().product.findMany({
        where: { id: { in: lines.map((l) => l.id) }, deletedAt: null },
        include: { images: true },
      })
    : [];

  const rows = lines
    .map((line) => {
      const product = products.find((p) => p.id === line.id);
      if (!product) return null;
      const price = unitPrice(product.price, product.discount);
      return { product, line, price, total: price * line.qty };
    })
    .filter(Boolean) as {
    product: (typeof products)[number];
    line: (typeof lines)[number];
    price: number;
    total: number;
  }[];

  const subtotal = rows.reduce((n, r) => n + r.total, 0);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="display text-4xl">Panier</h1>
      {rows.length === 0 ? (
        <p className="mt-8 text-muted-foreground">
          Votre panier est vide. <Link href="/shop" className="text-primary">Découvrir la boutique</Link>
        </p>
      ) : (
        <>
          <ul className="mt-8 divide-y rounded-2xl border bg-card">
            {rows.map(({ product, line, price, total }) => (
              <li key={product.id} className="flex gap-4 p-4">
                <div className="relative h-20 w-20 overflow-hidden rounded-xl bg-muted">
                  {(product.images[0]?.url || product.image) && (
                    <Image
                      src={product.images[0]?.url || product.image!}
                      alt={product.name}
                      fill
                      className="object-cover"
                      sizes="80px"
                    />
                  )}
                </div>
                <div className="flex flex-1 flex-col">
                  <Link href={`/shop/${product.slug}`} className="font-medium">
                    {product.name}
                  </Link>
                  <p className="text-sm text-muted-foreground">{formatDh(price)}</p>
                  <CartQty id={product.id} qty={line.qty} />
                </div>
                <p className="text-sm font-medium">{formatDh(total)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center justify-between">
            <p className="text-lg font-semibold">Sous-total {formatDh(subtotal)}</p>
            <Link href="/checkout" className="rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground">
              Commander
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
