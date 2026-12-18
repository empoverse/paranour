"use client";

import { useMemo } from "react";
import { categoryChain, childrenOf, type CategoryNode } from "@/lib/categories";
import { cn } from "@/lib/utils";

type CascadeValue = {
  level1: string;
  level2: string;
  level3: string;
};

function resolveFromId(
  categories: CategoryNode[],
  categoryId: string
): CascadeValue {
  const chain = categoryChain(categories, categoryId);
  return {
    level1: chain[0] || "",
    level2: chain[1] || "",
    level3: chain[2] || "",
  };
}

/** Deepest selected id among N1 / N2 / N3. */
export function cascadeCategoryId(value: CascadeValue) {
  return value.level3 || value.level2 || value.level1 || "";
}

export function CategoryCascade({
  categories,
  value,
  onChange,
  required,
  className,
}: {
  categories: CategoryNode[];
  value: string;
  onChange: (categoryId: string) => void;
  required?: boolean;
  className?: string;
}) {
  const cascade = useMemo(
    () => resolveFromId(categories, value),
    [categories, value]
  );

  const level1Options = useMemo(() => childrenOf(categories, null), [categories]);
  const level2Options = useMemo(
    () => (cascade.level1 ? childrenOf(categories, cascade.level1) : []),
    [categories, cascade.level1]
  );
  const level3Options = useMemo(
    () => (cascade.level2 ? childrenOf(categories, cascade.level2) : []),
    [categories, cascade.level2]
  );

  function setLevel(level: 1 | 2 | 3, id: string) {
    let next: CascadeValue = { ...cascade };
    if (level === 1) {
      next = { level1: id, level2: "", level3: "" };
    } else if (level === 2) {
      next = { level1: cascade.level1, level2: id, level3: "" };
    } else {
      next = { level1: cascade.level1, level2: cascade.level2, level3: id };
    }
    onChange(cascadeCategoryId(next));
  }

  const selectedId = cascadeCategoryId(cascade);
  const selectedLabel = useMemo(() => {
    if (!selectedId) return null;
    const names = categoryChain(categories, selectedId)
      .map((id) => categories.find((c) => c.id === id)?.name)
      .filter(Boolean);
    return names.join(" › ");
  }, [categories, selectedId]);

  const selectClass =
    "h-11 w-full rounded-xl border border-border bg-card px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className={cn("grid gap-3", className)}>
      <input type="hidden" name="categoryId" value={selectedId} required={required} />

      <div className="overflow-hidden rounded-2xl border border-border bg-secondary/20">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            Catégorie
          </p>
          {selectedLabel ? (
            <p className="truncate text-xs text-foreground">{selectedLabel}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Choisir un niveau 1, 2 ou 3</p>
          )}
        </div>

        <div className="grid gap-3 p-3 sm:grid-cols-3">
          <label className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">
              Niveau 1 <span className="text-destructive">*</span>
            </span>
            <select
              value={cascade.level1}
              onChange={(e) => setLevel(1, e.target.value)}
              required={required}
              className={selectClass}
            >
              <option value="">Rayon…</option>
              {level1Options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">Niveau 2</span>
            <select
              value={cascade.level2}
              onChange={(e) => setLevel(2, e.target.value)}
              disabled={!cascade.level1 || level2Options.length === 0}
              className={selectClass}
            >
              <option value="">
                {!cascade.level1
                  ? "Choisir N1 d’abord"
                  : level2Options.length === 0
                    ? "Aucun sous-rayon"
                    : "Optionnel…"}
              </option>
              {level2Options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">Niveau 3</span>
            <select
              value={cascade.level3}
              onChange={(e) => setLevel(3, e.target.value)}
              disabled={!cascade.level2 || level3Options.length === 0}
              className={selectClass}
            >
              <option value="">
                {!cascade.level2
                  ? "Choisir N2 d’abord"
                  : level3Options.length === 0
                    ? "Aucun sous-rayon"
                    : "Optionnel…"}
              </option>
              {level3Options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex gap-1.5 border-t border-border px-3 py-2">
          {[1, 2, 3].map((n) => {
            const active =
              (n === 1 && !!cascade.level1 && !cascade.level2) ||
              (n === 2 && !!cascade.level2 && !cascade.level3) ||
              (n === 3 && !!cascade.level3);
            const filled =
              (n === 1 && !!cascade.level1) ||
              (n === 2 && !!cascade.level2) ||
              (n === 3 && !!cascade.level3);
            return (
              <span
                key={n}
                className={cn(
                  "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-[10px] font-medium",
                  active
                    ? "bg-primary text-primary-foreground"
                    : filled
                      ? "bg-secondary text-foreground"
                      : "bg-secondary/60 text-muted-foreground"
                )}
              >
                N{n}
              </span>
            );
          })}
          <span className="ml-auto self-center text-[11px] text-muted-foreground">
            Le produit est lié au niveau le plus précis choisi
          </span>
        </div>
      </div>
    </div>
  );
}
