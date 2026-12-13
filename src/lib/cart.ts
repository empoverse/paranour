import { cookies } from "next/headers";
import { CART_COOKIE, WISHLIST_COOKIE } from "./constants";

export type CartLine = { id: string; qty: number };

export function parseCart(raw?: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { items?: CartLine[] } | CartLine[];
    const items = Array.isArray(data) ? data : data.items ?? [];
    return items.filter((i) => i.id && i.qty > 0);
  } catch {
    return [];
  }
}

export async function readCart(): Promise<CartLine[]> {
  return parseCart(cookies().get(CART_COOKIE)?.value);
}

export async function writeCart(items: CartLine[]) {
  cookies().set(CART_COOKIE, JSON.stringify({ items }), {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function readWishlist(): Promise<string[]> {
  const raw = cookies().get(WISHLIST_COOKIE)?.value;
  if (!raw) return [];
  try {
    const ids = JSON.parse(raw) as string[];
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

export async function writeWishlist(ids: string[]) {
  cookies().set(WISHLIST_COOKIE, JSON.stringify(ids), {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
}
