"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { Pencil } from "lucide-react";
import { formatDh, unitPrice } from "@/lib/money";
import { deleteProduct } from "@/lib/actions/admin";
import { DataTable, RowActions, TableToolbar, Td } from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { ProductForm, type ProductFormValue } from "@/components/studio/product-form";
import { type HashtagOption } from "@/components/studio/hashtag-picker";
import { DeleteButton } from "@/components/studio/delete-button";
import { Button } from "@/components/ui/button";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";

type Category = { id: string; name: string; parentId: string | null; children: { id: string }[] };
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

  const searchFn = useCallback((row: Row, q: string) => {
    return [
      row.name,
      row.sku,
      row.category.name,
      ...(row.hashtags?.map((h) => h.name) ?? []),
    ].some((v) => normalizeSearch(v).includes(q));
  }, []);

  const filterFn = useCallback((row: Row, filters: Record<string, string>) => {
    if (filters.status === "published" && !row.isPublished) return false;
    if (filters.status === "hidden" && row.isPublished) return false;
    if (filters.stock === "low" && row.stock > 5) return false;
    if (filters.stock === "out" && row.stock > 0) return false;
    if (filters.category && row.categoryId !== filters.category) return false;
    return true;
  }, []);

  const table = useTableQuery({ data: products, searchFn, filterFn, pageSize: 10 });
  const leafCategories = categories.filter((c) => c.children.length === 0);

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
            key: "category",
            label: "Rayon",
            value: table.filters.category || "",
            onChange: (v) => table.setFilter("category", v),
            options: leafCategories.map((c) => ({ value: c.id, label: c.name })),
          },
        ]}
      />
      <DataTable columns={["Produit", "Rayon", "Prix", "Stock", "Statut", ""]} empty="Aucun produit.">
        {table.rows.map((p) => (
          <tr key={p.id} className="hover:bg-secondary/30">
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
            <Td>{p.category.name}</Td>
            <Td>{formatDh(unitPrice(p.price, p.discount))}</Td>
            <Td>{p.stock}</Td>
            <Td>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                {p.isPublished ? "Publié" : "Masqué"}
              </span>
            </Td>
            <Td>
              <RowActions>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(p);
                    setOpen(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Éditer
                </Button>
                <DeleteButton
                  title="Supprimer le produit ?"
                  description={`${p.name} sera retiré du catalogue.`}
                  onDelete={deleteProduct.bind(null, p.id)}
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
