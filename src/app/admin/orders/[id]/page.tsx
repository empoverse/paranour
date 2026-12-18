import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { formatDh } from "@/lib/money";
import { STORE } from "@/lib/constants";
import { OrderStatusSelect } from "@/components/studio/order-status";
import { OrderEditPanel } from "@/components/studio/order-edit-panel";

export default async function OrderDetail({ params }: { params: { id: string } }) {
  const prisma = getPrisma();
  const [order, products] = await Promise.all([
    prisma.order.findUnique({
      where: { id: params.id },
      include: { shipping: true, products: true },
    }),
    prisma.product.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        name: true,
        price: true,
        discount: true,
        stock: true,
      },
      orderBy: { name: "asc" },
    }),
  ]);
  if (!order) notFound();

  const wa = `${STORE.whatsapp}?text=${encodeURIComponent(
    `Bonjour ${order.shipping.fullName}, votre commande ${STORE.name} (${order.id}) : ${order.status}`
  )}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="text-sm text-muted-foreground underline">
            ← Commandes
          </Link>
          <h1 className="display mt-2 text-3xl">{order.shipping.fullName}</h1>
        </div>
        <OrderEditPanel
          order={{
            id: order.id,
            status: order.status,
            paymentMethod: order.paymentMethod,
            notes: order.notes,
            userId: order.userId,
            shipping: {
              fullName: order.shipping.fullName,
              address: order.shipping.address,
              telephone: order.shipping.telephone,
              city: order.shipping.city,
              email: order.shipping.email,
            },
            products: order.products.map((p) => ({
              productId: p.productId,
              quantity: p.quantity,
              name: p.name,
              unitPrice: p.unitPrice,
            })),
          }}
          products={products}
        />
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 text-sm">
        <p>{order.shipping.address}</p>
        <p>
          {order.shipping.city} · {order.shipping.telephone}
        </p>
        <p>{order.shipping.email}</p>
        <p className="mt-2">
          {order.paymentMethod === "cod" ? "Paiement à la livraison" : "Virement"} ·{" "}
          {formatDh(order.total)}
        </p>
        {order.notes && <p className="mt-2 text-muted-foreground">{order.notes}</p>}
      </div>
      <OrderStatusSelect id={order.id} value={order.status} />
      <ul className="divide-y rounded-2xl border border-border bg-card">
        {order.products.map((p) => (
          <li key={p.id} className="flex justify-between p-4 text-sm">
            <span>
              {p.name} × {p.quantity}
            </span>
            <span>{formatDh(p.unitPrice * p.quantity)}</span>
          </li>
        ))}
      </ul>
      <a
        href={wa}
        className="inline-flex rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground"
        target="_blank"
        rel="noreferrer"
      >
        WhatsApp client
      </a>
    </div>
  );
}
