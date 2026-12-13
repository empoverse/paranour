import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { formatDh } from "@/lib/money";
import { STORE } from "@/lib/constants";
import { OrderStatusSelect } from "@/components/studio/order-status";

export default async function OrderDetail({ params }: { params: { id: string } }) {
  const order = await getPrisma().order.findUnique({
    where: { id: params.id },
    include: { shipping: true, products: true },
  });
  if (!order) notFound();
  const wa = `${STORE.whatsapp}?text=${encodeURIComponent(
    `Bonjour ${order.shipping.fullName}, votre commande ${STORE.name} (${order.id}) : ${order.status}`
  )}`;

  return (
    <div className="space-y-6">
      <h1 className="display text-3xl">{order.shipping.fullName}</h1>
      <div className="rounded-2xl border border-border bg-card p-4 text-sm">
        <p>{order.shipping.address}</p>
        <p>
          {order.shipping.city} · {order.shipping.telephone}
        </p>
        <p>{order.shipping.email}</p>
        <p className="mt-2">
          {order.paymentMethod === "cod" ? "Paiement à la livraison" : "Virement"} · {formatDh(order.total)}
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
      <a href={wa} className="inline-flex rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground" target="_blank" rel="noreferrer">
        WhatsApp client
      </a>
    </div>
  );
}
