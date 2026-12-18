"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Pencil } from "lucide-react";
import { toast } from "sonner";
import { deleteCategory, saveCategory } from "@/lib/actions/admin";
import {
  DataTable,
  Td,
  TableRowCheckbox,
  selectableRowClass,
} from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { BulkDeleteBar, runBulkDelete } from "@/components/studio/selection";
import { RowActionsMenu } from "@/components/studio/row-actions-menu";
import { Button } from "@/components/ui/button";
import { useRowSelection } from "@/hooks/use-row-selection";
import { normalizeSearch } from "@/hooks/use-table-query";

type Category = { id: string; name: string; parentId: string | null; level: number };
type TreeNode = Category & { children: TreeNode[] };

function buildTree(categories: Category[]): TreeNode[] {
  const map = new Map<string, TreeNode>();
  categories.forEach((c) => map.set(c.id, { ...c, children: [] }));
  const roots: TreeNode[] = [];
  map.forEach((node) => {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(roots);
  return roots;
}

function matchesLevel(node: TreeNode, levelFilter: string) {
  if (!levelFilter) return true;
  const level = Number(levelFilter);
  return level >= 3 ? node.level >= 3 : node.level === level;
}

function filterTree(nodes: TreeNode[], query: string, levelFilter: string): TreeNode[] {
  const q = normalizeSearch(query.trim());

  const walk = (list: TreeNode[]): TreeNode[] => {
    const out: TreeNode[] = [];
    for (const node of list) {
      const children = walk(node.children);
      const nameMatch = !q || normalizeSearch(node.name).includes(q);
      const levelMatch = matchesLevel(node, levelFilter);
      const selfMatch = nameMatch && levelMatch;

      if (selfMatch) {
        out.push({
          ...node,
          children: q && nameMatch ? node.children : children,
        });
      } else if (children.length > 0) {
        out.push({ ...node, children });
      }
    }
    return out;
  };

  return walk(nodes);
}

function flattenVisible(nodes: TreeNode[], collapsed: Set<string>, acc: TreeNode[] = []): TreeNode[] {
  for (const node of nodes) {
    acc.push(node);
    if (node.children.length > 0 && !collapsed.has(node.id)) {
      flattenVisible(node.children, collapsed, acc);
    }
  }
  return acc;
}

function collectBranchIds(nodes: TreeNode[], acc: string[] = []): string[] {
  for (const node of nodes) {
    if (node.children.length > 0) {
      acc.push(node.id);
      collectBranchIds(node.children, acc);
    }
  }
  return acc;
}

function countDescendants(node: TreeNode): number {
  return node.children.reduce((sum, child) => sum + 1 + countDescendants(child), 0);
}

export function CategoriesTable({ categories }: { categories: Category[] }) {
  const fullTree = useMemo(() => buildTree(categories), [categories]);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const filteredTree = useMemo(
    () => filterTree(fullTree, search, levelFilter),
    [fullTree, search, levelFilter]
  );
  const branchIds = useMemo(() => collectBranchIds(filteredTree), [filteredTree]);
  const isFiltering = Boolean(search.trim() || levelFilter);

  useEffect(() => {
    if (isFiltering) setCollapsed(new Set());
    setPage(1);
  }, [search, levelFilter, isFiltering]);

  const visible = useMemo(
    () => flattenVisible(filteredTree, isFiltering ? new Set() : collapsed),
    [filteredTree, collapsed, isFiltering]
  );
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const paged = visible.slice((page - 1) * pageSize, page * pageSize);
  const pageIds = useMemo(() => paged.map((c) => c.id), [paged]);
  const selection = useRowSelection(pageIds);
  const allCollapsed = !isFiltering && branchIds.length > 0 && branchIds.every((id) => collapsed.has(id));

  function toggle(id: string) {
    if (isFiltering) return;
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openCreate(parentId?: string | null) {
    setEditing(parentId ? ({ id: "", name: "", parentId, level: 1 } as Category) : null);
    setOpen(true);
  }

  return (
    <div>
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <h1 className="display text-3xl">Rayons</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {categories.length} élément{categories.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {branchIds.length > 0 && !isFiltering && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(branchIds))}
            >
              {allCollapsed ? (
                <>
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                  Tout ouvrir
                </>
              ) : (
                <>
                  <ChevronsDownUp className="h-3.5 w-3.5" />
                  Tout fermer
                </>
              )}
            </Button>
          )}
          <Button type="button" onClick={() => openCreate()} className="rounded-full">
            Ajouter
          </Button>
        </div>
      </div>

      <TableControls
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Nom du rayon…"
        total={visible.length}
        allTotal={categories.length}
        filters={[
          {
            key: "level",
            label: "Niveau",
            value: levelFilter,
            onChange: setLevelFilter,
            options: [
              { value: "1", label: "Niveau 1" },
              { value: "2", label: "Niveau 2" },
              { value: "3", label: "Niveau 3+" },
            ],
          },
        ]}
      />

      <BulkDeleteBar
        selectedIds={selection.selectedIds}
        onClear={selection.clear}
        noun="rayon"
        title="Supprimer les rayons ?"
        description="Seuls les rayons sans sous-rayons ni produits pourront être supprimés."
        onDelete={(ids) => runBulkDelete(ids, deleteCategory)}
      />
      <DataTable
        columns={["Nom", "Niveau", "Sous-rayons", ""]}
        empty="Aucun rayon."
        selection={{ state: selection.pageState, onTogglePage: selection.togglePage }}
      >
        {paged.map((c) => {
          const hasChildren = c.children.length > 0;
          const isCollapsed = !isFiltering && collapsed.has(c.id);
          const childCount = countDescendants(c);
          const selected = selection.isSelected(c.id);
          return (
            <tr key={c.id} className={selectableRowClass(selected)}>
              <Td className="w-12 px-3">
                <TableRowCheckbox
                  checked={selected}
                  onChange={() => selection.toggle(c.id)}
                  label={`Sélectionner ${c.name}`}
                />
              </Td>
              <Td>
                <div
                  className="flex items-center gap-1.5"
                  style={{ paddingLeft: `${(c.level - 1) * 16}px` }}
                >
                  {hasChildren && !isFiltering ? (
                    <button
                      type="button"
                      onClick={() => toggle(c.id)}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                      aria-expanded={!isCollapsed}
                      aria-label={isCollapsed ? "Ouvrir le groupe" : "Fermer le groupe"}
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  ) : (
                    <span className="inline-block w-7 shrink-0" />
                  )}
                  <span className={`min-w-0 truncate ${hasChildren ? "font-medium" : ""}`}>
                    {c.name}
                  </span>
                </div>
              </Td>
              <Td>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">niv. {c.level}</span>
              </Td>
              <Td className="text-muted-foreground">
                {hasChildren ? `${childCount}` : "—"}
              </Td>
              <Td>
                <RowActionsMenu
                  items={[
                    {
                      type: "button",
                      label: "Sous-rayon",
                      onSelect: () => openCreate(c.id),
                    },
                    {
                      type: "button",
                      label: "Éditer",
                      icon: Pencil,
                      onSelect: () => {
                        setEditing(c);
                        setOpen(true);
                      },
                    },
                    { type: "separator" },
                    {
                      type: "delete",
                      title: "Supprimer le rayon ?",
                      description: `${c.name} sera retiré.`,
                      onDelete: () => deleteCategory(c.id),
                    },
                  ]}
                />
              </Td>
            </tr>
          );
        })}
      </DataTable>
      <TablePagination
        page={page}
        pageCount={pageCount}
        pageSize={pageSize}
        total={visible.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />

      <StudioModal
        open={open}
        onOpenChange={setOpen}
        title={editing?.id ? "Éditer le rayon" : "Nouveau rayon"}
      >
        <form
          key={editing?.id || `new-${editing?.parentId || "root"}`}
          className="grid gap-3"
          action={(fd) =>
            start(async () => {
              try {
                if (editing?.id) fd.set("id", editing.id);
                await saveCategory(fd);
                toast.success(editing?.id ? "Rayon mis à jour" : "Rayon créé");
                if (editing?.parentId) {
                  setCollapsed((prev) => {
                    const next = new Set(prev);
                    next.delete(editing.parentId!);
                    return next;
                  });
                }
                router.refresh();
                setOpen(false);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Erreur");
              }
            })
          }
        >
          <input
            name="name"
            required
            defaultValue={editing?.id ? editing.name : ""}
            placeholder="Nom"
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
          <select
            name="parentId"
            defaultValue={editing?.parentId ?? ""}
            className="h-11 rounded-xl border border-border bg-card px-3"
          >
            <option value="">Racine</option>
            {categories
              .filter((c) => c.id !== editing?.id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {"— ".repeat(c.level - 1)}
                  {c.name}
                </option>
              ))}
          </select>
          <Button disabled={pending} className="w-full rounded-full">
            {pending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </form>
      </StudioModal>
    </div>
  );
}
