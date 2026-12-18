"use server";

import { revalidatePath } from "next/cache";
import { revalidateStorefront } from "@/lib/cache-tags";
import { getPrisma } from "@/lib/prisma";
import { readCart, writeCart } from "@/lib/cart";
import { auth } from "@/lib/session";
import { shippingCost, unitPrice, formatDh } from "@/lib/money";
import { MOROCCO_CITIES } from "@/lib/constants";
import { PaymentMethod } from "@prisma/client";
import { notifyAdmins, notifyLowStock } from "@/lib/notifications";

export type CheckoutState = { error?: string; orderId?: string };

export async function placeOrder(
  _prev: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  const fullName = String(formData.get("fullName") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const telephone = String(formData.get("telephone") || "").trim();
  const city = String(formData.get("city") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const notes = String(formData.get("notes") || "").trim();
  const paymentMethod = (formData.get("paymentMethod") || "cod") as PaymentMethod;

  if (fullName.length < 3) return { error: "Indiquez votre nom complet." };
  if (!address) return { error: "Adresse requise." };
  if (!/^[+\d\s-]{8,}$/.test(telephone)) return { error: "Téléphone invalide." };
  if (!MOROCCO_CITIES.includes(city as (typeof MOROCCO_CITIES)[number]) && !city) {
    return { error: "Ville requise." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Email invalide." };
  if (paymentMethod !== "cod" && paymentMethod !== "transfer") {
    return { error: "Mode de paiement invalide." };
  }

  const lines = await readCart();
  if (!lines.length) return { error: "Votre panier est vide." };

  const session = await auth();
  const prisma = getPrisma();

  try {
    const order = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: lines.map((l) => l.id) }, isPublished: true, deletedAt: null },
      });
      if (products.length !== lines.length) {
        throw new Error("Un produit n'est plus disponible.");
      }

      let subtotal = 0;
      const items = lines.map((line) => {
        const product = products.find((p) => p.id === line.id)!;
        if (product.stock < line.qty) {
          throw new Error(`Stock insuffisant pour ${product.name}.`);
        }
        const price = unitPrice(product.price, product.discount);
        subtotal += price * line.qty;
        return { product, line, price };
      });

      const shipping = shippingCost(subtotal);
      const total = subtotal + shipping;

      const created = await tx.order.create({
        data: {
          total,
          shippingCost: shipping,
          status: "pending",
          paymentMethod,
          notes: notes || null,
          ...(session?.user?.id ? { user: { connect: { id: session.user.id } } } : {}),
          shipping: {
            create: {
              fullName,
              address,
              telephone,
              city,
              country: "Maroc",
              email,
            },
          },
          products: {
            create: items.map(({ product, line, price }) => ({
              productId: product.id,
              quantity: line.qty,
              unitPrice: price,
              name: product.name,
            })),
          },
        },
      });

      for (const { product, line } of items) {
        await tx.product.update({
          where: { id: product.id },
          data: { stock: { decrement: line.qty } },
        });
      }

      return { created, items };
    });

    await writeCart([]);

    await notifyAdmins({
      type: "order",
      title: "Nouvelle commande",
      body: `${fullName} · ${city} · ${formatDh(order.created.total)} · ${paymentMethod.toUpperCase()}`,
      href: `/admin/orders/${order.created.id}`,
      meta: { orderId: order.created.id },
    });

    const stockAfter = await prisma.product.findMany({
      where: { id: { in: order.items.map(({ product }) => product.id) } },
      select: { id: true, name: true, stock: true },
    });
    await notifyLowStock(stockAfter);

    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    revalidateStorefront(["/cart"]);
    return { orderId: order.created.id };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Impossible de créer la commande.",
    };
  }
}
