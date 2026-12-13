"use client";

import { useCallback, useState } from "react";
import { Pencil } from "lucide-react";
import { deleteHashtag } from "@/lib/actions/admin";
import { DataTable, RowActions, TableToolbar, Td } from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { HashtagForm, type HashtagFormValue } from "@/components/studio/hashtag-form";
import { DeleteButton } from "@/components/studio/delete-button";
import { Button } from "@/components/ui/button";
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
      <DataTable columns={["Tag", "Produits", "Promos", "Pubs", ""]} empty="Aucun hashtag.">
        {table.rows.map((tag) => (
          <tr key={tag.id} className="hover:bg-secondary/30">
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
              <RowActions>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(tag);
                    setOpen(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Éditer
                </Button>
                <DeleteButton
                  title="Supprimer le hashtag ?"
                  description={`#${tag.name} sera détaché des contenus liés.`}
                  onDelete={deleteHashtag.bind(null, tag.id)}
                />
              </RowActions>
            </Td>
          </tr>
        ))}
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
