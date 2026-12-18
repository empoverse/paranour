"use client";

import { useEffect, useRef } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SortDir } from "@/hooks/use-table-query";

export type StudioColumnDef = {
  id: string;
  label: string;
  sortable?: boolean;
  sortDir?: SortDir | null;
  onSort?: () => void;
};

export function StudioToolbar({
  title,
  count,
  onAdd,
  addLabel = "Ajouter",
}: {
  title: string;
  count?: number;
  onAdd?: () => void;
  addLabel?: string;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="display text-3xl">{title}</h1>
        {typeof count === "number" ? (
          <p className="mt-1 text-xs text-muted-foreground">
            {count} élément{count === 1 ? "" : "s"}
          </p>
        ) : null}
      </div>
      {onAdd ? (
        <Button type="button" onClick={onAdd} className="rounded-full">
          <Plus className="h-4 w-4" />
          {addLabel}
        </Button>
      ) : null}
    </div>
  );
}

function StudioCheck({
  checked,
  indeterminate,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current && indeterminate != null) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  // No className — avoids the stale HMR className hydration fight.
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={label}
      onClick={(e) => e.stopPropagation()}
    />
  );
}

function normalizeColumns(columns: Array<string | StudioColumnDef>): StudioColumnDef[] {
  return columns.map((col, i) => {
    if (typeof col === "string") {
      return { id: col || `actions-${i}`, label: col || "Actions" };
    }
    return col;
  });
}

export function StudioGrid({
  columns,
  children,
  empty,
  selection,
}: {
  columns: Array<string | StudioColumnDef>;
  children: React.ReactNode;
  empty?: string;
  selection?: {
    state: "all" | "some" | "none";
    onTogglePage: () => void;
  };
}) {
  const rows = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  const cols = normalizeColumns(columns);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="border-b border-border bg-secondary/40 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            <tr>
              {selection ? (
                <th className="w-12 px-3 py-3 font-medium">
                  <StudioCheck
                    checked={selection.state === "all"}
                    indeterminate={selection.state === "some"}
                    onChange={selection.onTogglePage}
                    label="Tout sélectionner sur cette page"
                  />
                </th>
              ) : null}
              {cols.map((col) => {
                const isActions = !col.label || col.id === "actions";
                if (!col.sortable || isActions) {
                  return (
                    <th
                      key={col.id}
                      className={cn(
                        "px-4 py-3 font-medium",
                        isActions && "w-[1%] whitespace-nowrap text-right"
                      )}
                    >
                      {col.label || "Actions"}
                    </th>
                  );
                }
                const Icon =
                  col.sortDir === "asc" ? ArrowUp : col.sortDir === "desc" ? ArrowDown : ArrowUpDown;
                return (
                  <th key={col.id} className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={col.onSort}
                      className={cn(
                        "inline-flex items-center gap-1 uppercase tracking-[0.12em] transition-colors",
                        col.sortDir ? "text-foreground" : "hover:text-foreground"
                      )}
                    >
                      {col.label}
                      <Icon className="h-3 w-3 opacity-70" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">{rows}</tbody>
        </table>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          {empty || "Aucun élément."}
        </p>
      ) : null}
    </div>
  );
}

export function StudioCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={cn("px-4 py-3 align-middle", className)}>{children}</td>;
}

export function StudioRowCheck({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return <StudioCheck checked={checked} onChange={onChange} label={label} />;
}

export function studioRowClass(selected: boolean) {
  return cn("hover:bg-secondary/30", selected && "bg-primary/5");
}
