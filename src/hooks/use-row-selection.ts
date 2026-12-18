"use client";

import { useCallback, useMemo, useState } from "react";

export function useRowSelection(pageIds: string[]) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const togglePage = useCallback(() => {
    setSelected((prev) => {
      const next = new Set(prev);
      const allOnPage = pageIds.length > 0 && pageIds.every((id) => next.has(id));
      if (allOnPage) {
        pageIds.forEach((id) => next.delete(id));
      } else {
        pageIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }, [pageIds]);

  const clear = useCallback(() => setSelected(new Set()), []);

  const isSelected = useCallback((id: string) => selected.has(id), [selected]);

  const pageState = useMemo(() => {
    if (!pageIds.length) return "none" as const;
    const count = pageIds.filter((id) => selected.has(id)).length;
    if (count === 0) return "none" as const;
    if (count === pageIds.length) return "all" as const;
    return "some" as const;
  }, [pageIds, selected]);

  const selectedIds = useMemo(() => Array.from(selected), [selected]);

  return {
    selected,
    selectedIds,
    count: selected.size,
    toggle,
    togglePage,
    clear,
    isSelected,
    pageState,
  };
}
