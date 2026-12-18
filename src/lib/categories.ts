export type CategoryNode = {
  id: string;
  name: string;
  parentId: string | null;
  level?: number;
  children?: { id: string }[];
};

export function categoryPath(
  categories: { id: string; name: string; parentId: string | null }[],
  id: string
) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const parts: string[] = [];
  let cur: string | null = id;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const node = byId.get(cur);
    if (!node) break;
    parts.unshift(node.name);
    cur = node.parentId;
  }
  return parts.join(" › ");
}

/** Flat list sorted by hierarchy path for selects (any level). */
export function categoriesForSelect(categories: CategoryNode[]) {
  return [...categories]
    .map((c) => ({
      ...c,
      path: categoryPath(categories, c.id),
      level: c.level ?? pathLevel(categories, c.id),
    }))
    .sort((a, b) => a.path.localeCompare(b.path, "fr"));
}

function pathLevel(
  categories: { id: string; parentId: string | null }[],
  id: string
) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  let level = 0;
  let cur: string | null = id;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const node = byId.get(cur);
    if (!node) break;
    level += 1;
    cur = node.parentId;
  }
  return level || 1;
}

/** Category id + all descendant ids (for shop filters). */
export function categorySubtreeIds(
  categories: { id: string; parentId: string | null }[],
  rootId: string
) {
  const childrenOf = new Map<string, string[]>();
  for (const c of categories) {
    if (!c.parentId) continue;
    const list = childrenOf.get(c.parentId) ?? [];
    list.push(c.id);
    childrenOf.set(c.parentId, list);
  }
  const ids = [rootId];
  const queue = [rootId];
  while (queue.length) {
    const id = queue.shift()!;
    for (const child of childrenOf.get(id) ?? []) {
      ids.push(child);
      queue.push(child);
    }
  }
  return ids;
}

/** Ancestor chain from root → node, e.g. [L1, L2, L3]. */
export function categoryChain(
  categories: { id: string; parentId: string | null }[],
  id: string | null | undefined
): string[] {
  if (!id) return [];
  const byId = new Map(categories.map((c) => [c.id, c]));
  const chain: string[] = [];
  let cur: string | null = id;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const node = byId.get(cur);
    if (!node) break;
    chain.unshift(node.id);
    cur = node.parentId;
  }
  return chain;
}

export function childrenOf(
  categories: CategoryNode[],
  parentId: string | null
) {
  return categories
    .filter((c) => c.parentId === parentId)
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
