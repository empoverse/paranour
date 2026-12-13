"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { Pencil } from "lucide-react";
import { deleteBrand } from "@/lib/actions/admin";
import { DataTable, RowActions, TableToolbar, Td } from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { BrandForm, type BrandFormValue } from "@/components/studio/brand-form";
import { DeleteButton } from "@/components/studio/delete-button";
import { Button } from "@/components/ui/button";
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
      <DataTable columns={["Marque", "Produits", ""]} empty="Aucune marque.">
        {table.rows.map((b) => (
          <tr key={b.id} className="hover:bg-secondary/30">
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
              <RowActions>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(b);
                    setOpen(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Éditer
                </Button>
                <DeleteButton
                  title="Supprimer la marque ?"
                  description={`${b.name} sera détachée des produits.`}
                  onDelete={deleteBrand.bind(null, b.id)}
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
