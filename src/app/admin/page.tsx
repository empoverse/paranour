import Link from "next/link";
import { getAdminStats } from "@/lib/queries";
import { getPrisma } from "@/lib/prisma";
import { formatDh } from "@/lib/money";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/constants";
import { EnablePush } from "@/components/pwa/enable-push";

export const metadata = { title: "Admin" };

export default async function AdminHome() {
  const [stats, orders] = await Promise.all([
    getAdminStats(),
    getPrisma().order.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { shipping: true },
    }),
  ]);

  const cards = [
    { label: "Produits", value: stats.products, href: "/admin/products" },
    { label: "Commandes", value: stats.orders, href: "/admin/orders" },
    { label: "À traiter", value: stats.pending, href: "/admin/orders" },
    { label: "Réservations", value: stats.reservations, href: "/admin/services" },
  ];

  return (
    <div className="space-y-8">
      <h1 className="display text-3xl">Studio</h1>
      <EnablePush audience="admin" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-secondary">
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="display mt-3 text-3xl leading-none">{c.value}</p>
          </Link>
        ))}
      </div>
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Dernières commandes</h2>
          <Link href="/admin/orders" className="text-sm text-muted-foreground">
            Voir
          </Link>
        </div>
        <div className="space-y-3">
          {orders.map((o) => (
            <Link
              key={o.id}
              href={`/admin/orders/${o.id}`}
              className="block rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">{o.shipping.fullName}</p>
                <p className="shrink-0">{formatDh(o.total)}</p>
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="rounded-full bg-secondary px-2 py-0.5 text-foreground">
                  {ORDER_STATUS_LABEL[o.status] ?? o.status}
                </span>
                <span>{o.shipping.city}</span>
                <span>{PAYMENT_LABEL[o.paymentMethod] ?? o.paymentMethod}</span>
              </p>
            </Link>
          ))}
          {orders.length === 0 && <p className="text-sm text-muted-foreground">Pas encore de commandes.</p>}
        </div>
      </section>
    </div>
  );
}
