"use client";

import { useEffect, useMemo, useState } from "react";

export type TableFilterOption = { value: string; label: string };
export type SortDir = "asc" | "desc";

function normalize(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function compareValues(a: unknown, b: unknown, dir: SortDir) {
  const mul = dir === "asc" ? 1 : -1;
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === "number" && typeof b === "number") return (a - b) * mul;
  return String(a).localeCompare(String(b), "fr", { sensitivity: "base", numeric: true }) * mul;
}

export function useTableQuery<T>({
  data,
  searchFn,
  filterFn,
  sortValue,
  defaultSortKey,
  defaultSortDir = "asc",
  pageSize = 10,
}: {
  data: T[];
  searchFn: (row: T, query: string) => boolean;
  filterFn?: (row: T, filters: Record<string, string>) => boolean;
  sortValue?: (row: T, key: string) => string | number | boolean | null | undefined;
  defaultSortKey?: string;
  defaultSortDir?: SortDir;
  pageSize?: number;
}) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey ?? null);
  const [sortDir, setSortDir] = useState<SortDir>(defaultSortDir);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSize);

  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    let rows = data.filter((row) => {
      if (q && !searchFn(row, q)) return false;
      if (filterFn && !filterFn(row, filters)) return false;
      return true;
    });

    if (sortKey && sortValue) {
      rows = [...rows].sort((a, b) =>
        compareValues(sortValue(a, sortKey), sortValue(b, sortKey), sortDir)
      );
    }
    return rows;
  }, [data, search, filters, searchFn, filterFn, sortKey, sortDir, sortValue]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / size));

  useEffect(() => {
    setPage(1);
  }, [search, filters, size, data, sortKey, sortDir]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const rows = useMemo(() => {
    const start = (page - 1) * size;
    return filtered.slice(start, start + size);
  }, [filtered, page, size]);

  function setFilter(key: string, value: string) {
    setFilters((prev) => {
      const next = { ...prev };
      if (!value) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  function clearFilters() {
    setFilters({});
  }

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir("asc");
  }

  return {
    search,
    setSearch,
    filters,
    setFilter,
    clearFilters,
    sortKey,
    sortDir,
    toggleSort,
    page,
    setPage,
    pageSize: size,
    setPageSize: setSize,
    pageCount,
    total: filtered.length,
    allTotal: data.length,
    rows,
    query: normalize(search.trim()),
  };
}

export { normalize as normalizeSearch };
