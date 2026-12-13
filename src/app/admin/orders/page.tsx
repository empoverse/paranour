import { getPrisma } from "@/lib/prisma";
import { OrdersTable } from "@/components/studio/orders-table";

export const metadata = { title: "Commandes" };

export default async function AdminOrders() {
  const orders = await getPrisma().order.findMany({
    orderBy: { createdAt: "desc" },
    include: { shipping: true, products: true },
  });

  return (
    <OrdersTable
      orders={orders.map((o) => ({
        ...o,
        createdAt: o.createdAt.toISOString(),
      }))}
    />
  );
}
