import { STORE } from "./constants";

export function unitPrice(price: number, discount?: number | null) {
  const d = discount ?? 0;
  return Math.max(price - d, 0);
}

export function formatDh(amount: number) {
  return `${amount.toLocaleString("fr-MA", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${STORE.currency}`;
}

export function shippingCost(subtotal: number) {
  return subtotal >= STORE.freeShippingFrom ? 0 : 0;
}
