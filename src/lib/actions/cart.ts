"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { readCart, writeCart, readWishlist, writeWishlist, type CartLine } from "@/lib/cart";

async function mutateCart(fn: (items: CartLine[]) => CartLine[]) {
  const next = fn(await readCart());
  await writeCart(next);
  // Cart badge updates client-side — only refresh the cart page.
  revalidatePath("/cart");
  return next;
}

export async function addToCart(productId: string, qty = 1) {
  const product = await getPrisma().product.findFirst({
    where: { id: productId, deletedAt: null },
    select: { id: true, stock: true, isPublished: true },
  });
  if (!product?.isPublished) throw new Error("Produit indisponible");

  return mutateCart((items) => {
    const existing = items.find((i) => i.id === productId);
    const nextQty = Math.min(product.stock, (existing?.qty ?? 0) + qty);
    if (nextQty < 1) return items.filter((i) => i.id !== productId);
    if (existing) {
      return items.map((i) => (i.id === productId ? { ...i, qty: nextQty } : i));
    }
    return [...items, { id: productId, qty: nextQty }];
  });
}

export async function setCartQty(productId: string, qty: number) {
  const product = await getPrisma().product.findUnique({
    where: { id: productId },
    select: { stock: true },
  });
  return mutateCart((items) => {
    if (qty <= 0) return items.filter((i) => i.id !== productId);
    const nextQty = Math.min(product?.stock ?? qty, qty);
    return items.map((i) => (i.id === productId ? { ...i, qty: nextQty } : i));
  });
}

export async function removeFromCart(productId: string) {
  return mutateCart((items) => items.filter((i) => i.id !== productId));
}

export async function clearCart() {
  return mutateCart(() => []);
}

export async function toggleWishlist(productId: string) {
  const ids = await readWishlist();
  const next = ids.includes(productId)
    ? ids.filter((id) => id !== productId)
    : [...ids, productId];
  await writeWishlist(next);
  return next;
}
