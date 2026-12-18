"use client";

import { useEffect, useRef } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CHECKBOX_CLASS =
  "h-4 w-4 shrink-0 cursor-pointer rounded border border-input accent-primary";

export function TableToolbar({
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

/** Header “select page” checkbox — owned by DataTable. */
export function TableSelectAll({
  state,
  onToggle,
  label = "Tout sélectionner sur cette page",
}: {
  state: "all" | "some" | "none";
  onToggle: () => void;
  label?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = state === "some";
  }, [state]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={state === "all"}
      onChange={onToggle}
      aria-label={label}
      className={CHECKBOX_CLASS}
      suppressHydrationWarning
    />
  );
}

/** Row checkbox — import from data-table (not selection). */
export function TableRowCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label?: string;
}) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={label || "Sélectionner la ligne"}
      className={CHECKBOX_CLASS}
      suppressHydrationWarning
      onClick={(e) => e.stopPropagation()}
    />
  );
}


export function selectableRowClass(selected: boolean) {
  return cn("hover:bg-secondary/30", selected && "bg-primary/5");
}

export function DataTable({
  columns,
  children,
  empty,
  selection,
}: {
  columns: string[];
  children: React.ReactNode;
  empty?: string;
  selection?: {
    state: "all" | "some" | "none";
    onTogglePage: () => void;
  };
}) {
  const rows = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-border bg-secondary/40 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            <tr>
              {selection ? (
                <th className="w-12 px-3 py-3 font-medium">
                  <TableSelectAll state={selection.state} onToggle={selection.onTogglePage} />
                </th>
              ) : null}
              {columns.map((col, i) => (
                <th
                  key={`${col || "actions"}-${i}`}
                  className={cn(
                    "px-4 py-3 font-medium",
                    !col && "w-[1%] whitespace-nowrap text-right"
                  )}
                >
                  {col || "Actions"}
                </th>
              ))}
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

export function Td({
  children,
  className,
  mono,
}: {
  children: React.ReactNode;
  className?: string;
  mono?: boolean;
}) {
  return (
    <td className={cn("px-4 py-3 align-middle", mono && "font-mono text-xs", className)}>
      {children}
    </td>
  );
}
