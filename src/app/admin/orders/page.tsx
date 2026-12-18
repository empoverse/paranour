import { getPrisma } from "@/lib/prisma";
import { OrdersTable } from "@/components/studio/orders-table";

export const metadata = { title: "Commandes" };

export default async function AdminOrders() {
  const prisma = getPrisma();
  const [orders, products] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: { shipping: true, products: true },
    }),
    prisma.product.findMany({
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

  return (
    <OrdersTable
      orders={orders.map((o) => ({
        id: o.id,
        total: o.total,
        status: o.status,
        paymentMethod: o.paymentMethod,
        notes: o.notes,
        userId: o.userId,
        createdAt: o.createdAt.toISOString(),
        shipping: {
          fullName: o.shipping.fullName,
          address: o.shipping.address,
          telephone: o.shipping.telephone,
          city: o.shipping.city,
          email: o.shipping.email,
        },
        products: o.products.map((p) => ({
          id: p.id,
          productId: p.productId,
          quantity: p.quantity,
          name: p.name,
          unitPrice: p.unitPrice,
        })),
      }))}
      products={products}
    />
  );
}
