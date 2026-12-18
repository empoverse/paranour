"use client";

import { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import { Pencil } from "lucide-react";
import { deleteBrand } from "@/lib/actions/admin";
import {
  DataTable,
  TableToolbar,
  Td,
  TableRowCheckbox,
  selectableRowClass,
} from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { BrandForm, type BrandFormValue } from "@/components/studio/brand-form";
import { BulkDeleteBar, runBulkDelete } from "@/components/studio/selection";
import { RowActionsMenu } from "@/components/studio/row-actions-menu";
import { useRowSelection } from "@/hooks/use-row-selection";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";

type Row = BrandFormValue & { _count: { products: number } };

export function BrandsTable({ brands }: { brands: Row[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);

  const searchFn = useCallback(
    (row: Row, q: string) => normalizeSearch(row.name).includes(q),
    []
  );
  const filterFn = useCallback((row: Row, filters: Record<string, string>) => {
    if (filters.usage === "used" && row._count.products === 0) return false;
    if (filters.usage === "unused" && row._count.products > 0) return false;
    return true;
  }, []);

  const table = useTableQuery({ data: brands, searchFn, filterFn, pageSize: 10 });
  const pageIds = useMemo(() => table.rows.map((r) => r.id), [table.rows]);
  const selection = useRowSelection(pageIds);

  return (
    <div>
      <TableToolbar
        title="Marques"
        count={table.allTotal}
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
      />
      <TableControls
        search={table.search}
        onSearch={table.setSearch}
        searchPlaceholder="Nom de marque…"
        total={table.total}
        allTotal={table.allTotal}
        filters={[
          {
            key: "usage",
            label: "Usage",
            value: table.filters.usage || "",
            onChange: (v) => table.setFilter("usage", v),
            options: [
              { value: "used", label: "Avec produits" },
              { value: "unused", label: "Sans produit" },
            ],
          },
        ]}
      />
      <BulkDeleteBar
        selectedIds={selection.selectedIds}
        onClear={selection.clear}
        noun="marque"
        title="Supprimer les marques ?"
        onDelete={(ids) => runBulkDelete(ids, deleteBrand)}
      />
      <DataTable
        columns={["Marque", "Produits", ""]}
        empty="Aucune marque."
        selection={{ state: selection.pageState, onTogglePage: selection.togglePage }}
      >
        {table.rows.map((b) => {
          const selected = selection.isSelected(b.id);
          return (
            <tr key={b.id} className={selectableRowClass(selected)}>
              <Td className="w-12 px-3">
                <TableRowCheckbox
                  checked={selected}
                  onChange={() => selection.toggle(b.id)}
                  label={`Sélectionner ${b.name}`}
                />
              </Td>
              <Td>
                <div className="flex items-center gap-3">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-secondary">
                    <Image src={b.image} alt="" fill className="object-cover" sizes="40px" />
                  </div>
                  <p className="font-medium">{b.name}</p>
                </div>
              </Td>
              <Td>{b._count.products}</Td>
              <Td>
                <RowActionsMenu
                  items={[
                    {
                      type: "button",
                      label: "Éditer",
                      icon: Pencil,
                      onSelect: () => {
                        setEditing(b);
                        setOpen(true);
                      },
                    },
                    { type: "separator" },
                    {
                      type: "delete",
                      title: "Supprimer la marque ?",
                      description: `${b.name} sera détachée des produits.`,
                      onDelete: () => deleteBrand(b.id),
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
        title={editing ? "Éditer la marque" : "Nouvelle marque"}
      >
        <BrandForm
          key={editing?.id || "new"}
          brand={editing || undefined}
          onSuccess={() => setOpen(false)}
        />
      </StudioModal>
    </div>
  );
}
