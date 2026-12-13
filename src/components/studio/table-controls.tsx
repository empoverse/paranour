"use client";

import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TableFilterOption } from "@/hooks/use-table-query";

export function TableControls({
  search,
  onSearch,
  searchPlaceholder = "Rechercher…",
  filters,
  total,
  allTotal,
  className,
}: {
  search: string;
  onSearch: (value: string) => void;
  searchPlaceholder?: string;
  filters?: {
    key: string;
    label: string;
    value: string;
    options: TableFilterOption[];
    onChange: (value: string) => void;
  }[];
  total: number;
  allTotal: number;
  className?: string;
}) {
  const activeFilters = (filters || []).filter((f) => f.value).length;
  const hasQuery = Boolean(search.trim()) || activeFilters > 0;

  return (
    <div className={cn("mb-4 space-y-3", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-11 w-full rounded-xl border border-border bg-card pl-9 pr-9 text-sm outline-none ring-ring focus:ring-1"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-secondary"
              aria-label="Effacer la recherche"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
        {filters?.map((filter) => (
          <select
            key={filter.key}
            value={filter.value}
            onChange={(e) => filter.onChange(e.target.value)}
            className="h-11 rounded-xl border border-border bg-card px-3 text-sm sm:max-w-[180px]"
            aria-label={filter.label}
          >
            <option value="">{filter.label}</option>
            {filter.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <p>
          {hasQuery
            ? `${total} résultat${total === 1 ? "" : "s"} sur ${allTotal}`
            : `${allTotal} élément${allTotal === 1 ? "" : "s"}`}
        </p>
        {hasQuery && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => {
              onSearch("");
              filters?.forEach((f) => f.onChange(""));
            }}
          >
            Réinitialiser
          </Button>
        )}
      </div>
    </div>
  );
}

export function TablePagination({
  page,
  pageCount,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground">
        {from}–{to} sur {total}
      </p>
      <div className="flex items-center gap-2">
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="h-9 rounded-lg border border-border bg-card px-2 text-xs"
          aria-label="Lignes par page"
        >
          {[5, 10, 20, 50].map((n) => (
            <option key={n} value={n}>
              {n} / page
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Préc.
        </Button>
        <span className="min-w-[4.5rem] text-center text-xs text-muted-foreground">
          {page} / {pageCount}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          Suiv.
        </Button>
      </div>
    </div>
  );
}
