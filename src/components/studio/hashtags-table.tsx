"use client";

import { useCallback, useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { deleteHashtag } from "@/lib/actions/admin";
import {
  DataTable,
  TableToolbar,
  Td,
  TableRowCheckbox,
  selectableRowClass,
} from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { HashtagForm, type HashtagFormValue } from "@/components/studio/hashtag-form";
import { BulkDeleteBar, runBulkDelete } from "@/components/studio/selection";
import { RowActionsMenu } from "@/components/studio/row-actions-menu";
import { useRowSelection } from "@/hooks/use-row-selection";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";

type Row = HashtagFormValue & {
  _count: { products: number; promotions: number; publications: number };
};

export function HashtagsTable({ hashtags }: { hashtags: Row[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);

  const searchFn = useCallback(
    (row: Row, q: string) =>
      [row.name, row.description].some((v) => normalizeSearch(v).includes(q)),
    []
  );
  const filterFn = useCallback((row: Row, filters: Record<string, string>) => {
    const total = row._count.products + row._count.promotions + row._count.publications;
    if (filters.usage === "used" && total === 0) return false;
    if (filters.usage === "unused" && total > 0) return false;
    return true;
  }, []);

  const table = useTableQuery({ data: hashtags, searchFn, filterFn, pageSize: 10 });
  const pageIds = useMemo(() => table.rows.map((r) => r.id), [table.rows]);
  const selection = useRowSelection(pageIds);

  return (
    <div>
      <TableToolbar
        title="Hashtags"
        count={table.allTotal}
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
      />
      <TableControls
        search={table.search}
        onSearch={table.setSearch}
        searchPlaceholder="Nom du tag…"
        total={table.total}
        allTotal={table.allTotal}
        filters={[
          {
            key: "usage",
            label: "Usage",
            value: table.filters.usage || "",
            onChange: (v) => table.setFilter("usage", v),
            options: [
              { value: "used", label: "Utilisés" },
              { value: "unused", label: "Inutilisés" },
            ],
          },
        ]}
      />
      <BulkDeleteBar
        selectedIds={selection.selectedIds}
        onClear={selection.clear}
        noun="hashtag"
        title="Supprimer les hashtags ?"
        onDelete={(ids) => runBulkDelete(ids, deleteHashtag)}
      />
      <DataTable
        columns={["Tag", "Produits", "Promos", "Pubs", ""]}
        empty="Aucun hashtag."
        selection={{ state: selection.pageState, onTogglePage: selection.togglePage }}
      >
        {table.rows.map((tag) => {
          const selected = selection.isSelected(tag.id);
          return (
            <tr key={tag.id} className={selectableRowClass(selected)}>
              <Td className="w-12 px-3">
                <TableRowCheckbox
                  checked={selected}
                  onChange={() => selection.toggle(tag.id)}
                  label={`Sélectionner #${tag.name}`}
                />
              </Td>
              <Td>
                <div>
                  <p className="font-medium">#{tag.name}</p>
                  {tag.description && (
                    <p className="truncate text-[11px] text-muted-foreground">{tag.description}</p>
                  )}
                </div>
              </Td>
              <Td>{tag._count.products}</Td>
              <Td>{tag._count.promotions}</Td>
              <Td>{tag._count.publications}</Td>
              <Td>
                <RowActionsMenu
                  items={[
                    {
                      type: "button",
                      label: "Éditer",
                      icon: Pencil,
                      onSelect: () => {
                        setEditing(tag);
                        setOpen(true);
                      },
                    },
                    { type: "separator" },
                    {
                      type: "delete",
                      title: "Supprimer le hashtag ?",
                      description: `#${tag.name} sera détaché des contenus liés.`,
                      onDelete: () => deleteHashtag(tag.id),
                    },
                  ]}
                />
              </Td>
            </tr>
          );
        })}
      </DataTable>
      <TablePagination
        page={table.page}
        pageCount={table.pageCount}
        pageSize={table.pageSize}
        total={table.total}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
      />

      <StudioModal
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Éditer le hashtag" : "Nouveau hashtag"}
      >
        <HashtagForm
          key={editing?.id || "new"}
          hashtag={editing || undefined}
          onSuccess={() => setOpen(false)}
        />
      </StudioModal>
    </div>
  );
}
