"use client";

import { useEffect, useMemo, useState } from "react";

export type TableFilterOption = { value: string; label: string };

function normalize(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function useTableQuery<T>({
  data,
  searchFn,
  filterFn,
  pageSize = 10,
}: {
  data: T[];
  searchFn: (row: T, query: string) => boolean;
  filterFn?: (row: T, filters: Record<string, string>) => boolean;
  pageSize?: number;
}) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSize);

  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    return data.filter((row) => {
      if (q && !searchFn(row, q)) return false;
      if (filterFn && !filterFn(row, filters)) return false;
      return true;
    });
  }, [data, search, filters, searchFn, filterFn]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / size));

  useEffect(() => {
    setPage(1);
  }, [search, filters, size, data]);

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

  return {
    search,
    setSearch,
    filters,
    setFilter,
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
