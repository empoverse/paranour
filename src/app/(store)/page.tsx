import Link from "next/link";
import Image from "next/image";
import { getHomeData } from "@/lib/queries";
import { ProductCard } from "@/components/store/product-card";
import { STORE } from "@/lib/constants";
import { formatDh } from "@/lib/money";

export const revalidate = 120;

export default async function HomePage() {
  const data = await getHomeData();
  const hero = data.banners[0];

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-20">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-accent">Tétouan · Maroc</p>
            <h1 className="display mt-4 text-4xl leading-tight md:text-6xl">
              Le vivant, livré chez vous.
            </h1>
            <p className="mt-5 max-w-md text-muted-foreground">
              {STORE.tagline}. Paiement à la livraison, conseils WhatsApp, et un atelier au cœur de Tétouan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground"
              >
                Voir la boutique
              </Link>
              <a
                href={STORE.whatsapp}
                className="rounded-full border px-6 py-3 text-sm"
                target="_blank"
                rel="noreferrer"
              >
                Commander sur WhatsApp
              </a>
            </div>
          </div>
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-secondary md:aspect-[5/6]">
            {hero?.image ? (
              <Image
                src={hero.image}
                alt={hero.title}
                fill
                className="object-contain p-6 md:p-10"
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            ) : data.newest[0]?.images[0]?.url ? (
              <Image
                src={data.newest[0].images[0].url}
                alt={data.newest[0].name}
                fill
                className="object-contain p-6 md:p-10"
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            ) : (
              <div className="flex h-full items-center justify-center display text-4xl text-primary/40">pn</div>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-3 rounded-2xl border bg-card p-5 text-sm md:grid-cols-3">
          <p>Livraison Maroc · franco dès {formatDh(STORE.freeShippingFrom)}</p>
          <p>Paiement à la livraison (COD)</p>
          <p>Atelier & conseils à Tétouan</p>
        </div>
      </section>

      {data.categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-10">
          <h2 className="display text-3xl">Rayons</h2>
          <div className="mt-6 flex gap-3 overflow-x-auto pb-2">
            {data.categories.map((c) => (
              <Link
                key={c.id}
                href={`/shop?category=${c.slug}`}
                className="shrink-0 rounded-full border bg-card px-5 py-2 text-sm"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex items-end justify-between">
          <h2 className="display text-3xl">Nouveautés</h2>
          <Link href="/shop" className="text-sm text-muted-foreground">
            Tout voir
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {data.newest.map((p, i) => (
            <ProductCard key={p.id} product={p} priority={i < 2} />
          ))}
        </div>
        {data.newest.length === 0 && (
          <p className="mt-8 text-muted-foreground">Le catalogue se prépare — revenez très vite.</p>
        )}
      </section>

      {data.discounted.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-10">
          <h2 className="display text-3xl">Offres</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {data.discounted.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {data.services.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-10">
          <div className="flex items-end justify-between">
            <h2 className="display text-3xl">Services</h2>
            <Link href="/services" className="text-sm text-muted-foreground">
              Réserver
            </Link>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {data.services.slice(0, 3).map((s) => (
              <Link key={s.id} href="/services" className="overflow-hidden rounded-2xl border bg-card">
                <div className="relative aspect-[16/10] bg-muted">
                  {s.images[0] && (
                    <Image src={s.images[0].url} alt={s.title} fill className="object-cover" sizes="33vw" />
                  )}
                </div>
                <div className="p-4">
                  <p className="font-medium">{s.title}</p>
                  <p className="text-sm text-muted-foreground">{formatDh(s.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
