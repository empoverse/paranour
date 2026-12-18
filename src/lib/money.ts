import { STORE } from "./constants";

export function unitPrice(price: number, discount?: number | null) {
  const d = discount ?? 0;
  return Math.max(price - d, 0);
}

export function formatDh(amount: number) {
  // Fixed formatting (no locale) — avoids SSR/client number format mismatches
  const n = Number(amount);
  const formatted = Number.isFinite(n)
    ? n % 1 === 0
      ? String(n)
      : n.toFixed(2).replace(/\.?0+$/, "")
    : "0";
  return `${formatted} ${STORE.currency}`;
}

export function shippingCost(subtotal: number) {
  return subtotal >= STORE.freeShippingFrom ? 0 : 0;
}
