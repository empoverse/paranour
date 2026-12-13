import { NotificationType, Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { STORE } from "@/lib/constants";
import { sendPushToAudience } from "@/lib/web-push";

export async function notifyAdmins(input: {
  type: NotificationType;
  title: string;
  body: string;
  href?: string;
  meta?: Prisma.InputJsonValue;
}) {
  let id: string | undefined;
  try {
    const created = await getPrisma().adminNotification.create({
      data: {
        type: input.type,
        title: input.title,
        body: input.body,
        href: input.href,
        meta: input.meta,
      },
    });
    id = created.id;
  } catch (error) {
    console.error("notifyAdmins failed", error);
  }

  // Await push so serverless doesn't freeze the invocation before send completes
  try {
    await sendPushToAudience("admin", {
      title: input.title,
      body: input.body,
      href: input.href || "/admin",
      tag: id || `admin-${input.type}`,
    });
  } catch (error) {
    console.error("admin push failed", error);
  }
}

export async function notifyLowStock(products: { id: string; name: string; stock: number }[]) {
  const low = products.filter((p) => p.stock <= STORE.lowStockAt);
  for (const product of low) {
    await notifyAdmins({
      type: "stock",
      title: product.stock <= 0 ? "Rupture de stock" : "Stock faible",
      body: `${product.name} · ${product.stock} restant${product.stock === 1 ? "" : "s"}`,
      href: "/admin/products",
      meta: { productId: product.id, stock: product.stock },
    });
  }
}
