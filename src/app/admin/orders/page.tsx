import { getPrisma } from "@/lib/prisma";
import { AdminOrdersGrid } from "@/components/studio/admin-orders-grid";

export const metadata = { title: "Commandes" };

export default async function AdminOrders() {
  const prisma = getPrisma();
  const [orders, products] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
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

  return (
    <AdminOrdersGrid
      orders={orders.map((o) => ({
        id: o.id,
        total: Number(o.total),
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
          unitPrice: Number(p.unitPrice),
        })),
      }))}
      products={products.map((p) => ({
        id: p.id,
        name: p.name,
        price: Number(p.price),
        discount: p.discount == null ? null : Number(p.discount),
        stock: p.stock,
      }))}
    />
  );
}
