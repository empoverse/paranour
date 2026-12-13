"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { DataTable, RowActions, TableToolbar, Td } from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { MerchForm, type MerchItem } from "@/components/studio/merch-form";
import { type HashtagOption } from "@/components/studio/hashtag-picker";
import { DeleteButton } from "@/components/studio/delete-button";
import { Button } from "@/components/ui/button";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";

type Row = MerchItem & { product: { name: string } };

export function MerchTable({
  title,
  rows,
  products,
  hashtags = [],
  enableHashtags = false,
  saveAction,
  deleteAction,
  createLabel = "Ajouter",
}: {
  title: string;
  rows: Row[];
  products: { id: string; name: string }[];
  hashtags?: HashtagOption[];
  enableHashtags?: boolean;
  saveAction: (formData: FormData) => Promise<void>;
  deleteAction: (id: string) => Promise<void>;
  createLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);

  const searchFn = useCallback(
    (row: Row, q: string) =>
      [
        row.title,
        row.description,
        row.product.name,
        ...(row.hashtags?.map((h) => h.name) ?? []),
      ].some((v) => normalizeSearch(v).includes(q)),
    []
  );
  const filterFn = useCallback((row: Row, filters: Record<string, string>) => {
    if (filters.product && row.productId !== filters.product) return false;
    return true;
  }, []);

  const table = useTableQuery({ data: rows, searchFn, filterFn, pageSize: 10 });

  return (
    <div>
      <div className="mb-2">
        <Link href="/admin/content" className="text-xs text-muted-foreground">
          Visuels
        </Link>
      </div>
      <TableToolbar
        title={title}
        count={table.allTotal}
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
        addLabel={createLabel}
      />
      <TableControls
        search={table.search}
        onSearch={table.setSearch}
        searchPlaceholder="Titre, description, produit…"
        total={table.total}
        allTotal={table.allTotal}
        filters={[
          {
            key: "product",
            label: "Produit",
            value: table.filters.product || "",
            onChange: (v) => table.setFilter("product", v),
            options: products.map((p) => ({ value: p.id, label: p.name })),
          },
        ]}
      />
      <DataTable
        columns={enableHashtags ? ["Visuel", "Produit", "Tags", ""] : ["Visuel", "Produit", ""]}
        empty="Aucun élément."
      >
        {table.rows.map((row) => (
          <tr key={row.id} className="hover:bg-secondary/30">
            <Td>
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-secondary">
                  <Image src={row.image} alt="" fill className="object-cover" sizes="48px" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-medium">{row.title}</p>
                  {row.description && (
                    <p className="truncate text-[11px] text-muted-foreground">{row.description}</p>
                  )}
                </div>
              </div>
            </Td>
            <Td>{row.product.name}</Td>
            {enableHashtags && (
              <Td>
                {row.hashtags?.length ? (
                  <span className="text-xs text-muted-foreground">
                    {row.hashtags.map((h) => `#${h.name}`).join(" ")}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </Td>
            )}
            <Td>
              <RowActions>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(row);
                    setOpen(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Éditer
                </Button>
                <DeleteButton
                  title="Supprimer ?"
                  description={`${row.title} sera retiré.`}
                  onDelete={deleteAction.bind(null, row.id)}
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
        title={editing ? `Éditer — ${title}` : `Nouveau — ${title}`}
        wide
      >
        <MerchForm
          key={editing?.id || "new"}
          action={saveAction}
          products={products}
          hashtags={hashtags}
          enableHashtags={enableHashtags}
          item={editing || undefined}
          submitLabel="Enregistrer"
          successMessage="Enregistré"
          onSuccess={() => setOpen(false)}
        />
      </StudioModal>
    </div>
  );
}
