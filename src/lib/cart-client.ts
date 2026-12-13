export type CartLine = { id: string; qty: number };

/** Browser-safe cart cookie parser (mirrors server parseCart). */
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
