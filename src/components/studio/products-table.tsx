"use client";

import { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import { Pencil } from "lucide-react";
import { formatDh, unitPrice } from "@/lib/money";
import { deleteProduct } from "@/lib/actions/admin";
import { categoriesForSelect, categoryPath } from "@/lib/categories";
import { DataTable, TableToolbar, Td } from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { ProductForm, type ProductFormValue } from "@/components/studio/product-form";
import { type HashtagOption } from "@/components/studio/hashtag-picker";
import {
  BulkDeleteBar,
  RowCheckbox,
  runBulkDelete,
  selectableRowClass,
} from "@/components/studio/selection";
import { RowActionsMenu } from "@/components/studio/row-actions-menu";
import { useRowSelection } from "@/hooks/use-row-selection";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";

type Category = {
  id: string;
  name: string;
  parentId: string | null;
  level?: number;
  children: { id: string }[];
};
type Brand = { id: string; name: string };
type Row = ProductFormValue & {
  category: { name: string };
  image: string | null;
};

export function ProductsTable({
  products,
  categories,
  brands,
  hashtags,
}: {
  products: Row[];
  categories: Category[];
  brands: Brand[];
  hashtags: HashtagOption[];
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);

  const categoryOptions = categoriesForSelect(categories);
  const pathById = useCallback(
    (id: string) => categoryPath(categories, id),
    [categories]
  );

  const searchFn = useCallback(
    (row: Row, q: string) => {
      return [
        row.name,
        row.sku,
        row.category.name,
        pathById(row.categoryId),
        ...(row.hashtags?.map((h) => h.name) ?? []),
      ].some((v) => normalizeSearch(v).includes(q));
    },
    [pathById]
  );

  const filterFn = useCallback((row: Row, filters: Record<string, string>) => {
    if (filters.status === "published" && !row.isPublished) return false;
    if (filters.status === "hidden" && row.isPublished) return false;
    if (filters.stock === "low" && row.stock > 5) return false;
    if (filters.stock === "out" && row.stock > 0) return false;
    if (filters.category && row.categoryId !== filters.category) return false;
    if (filters.level) {
      const level = Number(filters.level);
      const cat = categories.find((c) => c.id === row.categoryId);
      const catLevel = cat?.level ?? pathById(row.categoryId).split(" › ").length;
      if (level >= 3 ? catLevel < 3 : catLevel !== level) return false;
    }
    return true;
  }, [categories, pathById]);

  const table = useTableQuery({ data: products, searchFn, filterFn, pageSize: 10 });
  const pageIds = useMemo(() => table.rows.map((r) => r.id), [table.rows]);
  const selection = useRowSelection(pageIds);

  return (
    <div>
      <TableToolbar
        title="Produits"
        count={table.allTotal}
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
        addLabel="Nouveau"
      />
      <TableControls
        search={table.search}
        onSearch={table.setSearch}
        searchPlaceholder="Nom, SKU, rayon…"
        total={table.total}
        allTotal={table.allTotal}
        filters={[
          {
            key: "status",
            label: "Statut",
            value: table.filters.status || "",
            onChange: (v) => table.setFilter("status", v),
            options: [
              { value: "published", label: "Publié" },
              { value: "hidden", label: "Masqué" },
            ],
          },
          {
            key: "stock",
            label: "Stock",
            value: table.filters.stock || "",
            onChange: (v) => table.setFilter("stock", v),
            options: [
              { value: "low", label: "Faible (≤5)" },
              { value: "out", label: "Rupture" },
            ],
          },
          {
            key: "level",
            label: "Niveau",
            value: table.filters.level || "",
            onChange: (v) => table.setFilter("level", v),
            options: [
              { value: "1", label: "N1" },
              { value: "2", label: "N2" },
              { value: "3", label: "N3+" },
            ],
          },
          {
            key: "category",
            label: "Rayon",
            value: table.filters.category || "",
            onChange: (v) => table.setFilter("category", v),
            options: categoryOptions.map((c) => ({
              value: c.id,
              label: `${c.path} (N${c.level})`,
            })),
          },
        ]}
      />
      <BulkDeleteBar
        selectedIds={selection.selectedIds}
        onClear={selection.clear}
        noun="produit"
        title="Supprimer les produits ?"
        onDelete={(ids) => runBulkDelete(ids, deleteProduct)}
      />
      <DataTable
        columns={["Produit", "Rayon", "Prix", "Stock", "Statut", ""]}
        empty="Aucun produit."
        selection={{ state: selection.pageState, onTogglePage: selection.togglePage }}
      >
        {table.rows.map((p) => {
          const selected = selection.isSelected(p.id);
          return (
            <tr key={p.id} className={selectableRowClass(selected)}>
              <Td className="w-12 px-3">
                <RowCheckbox
                  checked={selected}
                  onChange={() => selection.toggle(p.id)}
                  label={`Sélectionner ${p.name}`}
                />
              </Td>
              <Td>
                <div className="flex items-center gap-3">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-secondary">
                    {(p.images?.[0]?.url || p.image) && (
                      <Image
                        src={p.images?.[0]?.url || p.image!}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="40px"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{p.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {p.images?.length || (p.image ? 1 : 0)} img
                    </p>
                  </div>
                </div>
              </Td>
              <Td>
                <p className="max-w-[14rem] truncate text-sm">{pathById(p.categoryId)}</p>
              </Td>
              <Td>{formatDh(unitPrice(p.price, p.discount))}</Td>
              <Td>{p.stock}</Td>
              <Td>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                  {p.isPublished ? "Publié" : "Masqué"}
                </span>
              </Td>
              <Td>
                <RowActionsMenu
                  items={[
                    {
                      type: "button",
                      label: "Éditer",
                      icon: Pencil,
                      onSelect: () => {
                        setEditing(p);
                        setOpen(true);
                      },
                    },
                    { type: "separator" },
                    {
                      type: "delete",
                      title: "Supprimer le produit ?",
                      description: `${p.name} sera retiré du catalogue.`,
                      onDelete: () => deleteProduct(p.id),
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
        title={editing ? "Éditer le produit" : "Nouveau produit"}
        description="Photos, stock et publication boutique."
        wide
      >
        <ProductForm
          key={editing?.id || "new"}
          product={editing || undefined}
          categories={categories}
          brands={brands}
          hashtags={hashtags}
          onSuccess={() => setOpen(false)}
        />
      </StudioModal>
    </div>
  );
}
