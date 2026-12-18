"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Eye, Pencil } from "lucide-react";
import { toast } from "sonner";
import { formatDh, unitPrice } from "@/lib/money";
import { deleteProduct } from "@/lib/actions/admin";
import { categoriesForSelect, categoryPath } from "@/lib/categories";
import {
  StudioGrid,
  StudioToolbar,
  StudioCell,
  StudioRowCheck,
  studioRowClass,
  type StudioColumnDef,
} from "@/components/studio/admin-grid";
import {
  TableControls,
  TablePagination,
  type ColumnToggleOption,
} from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { ProductForm, type ProductFormValue } from "@/components/studio/product-form";
import { type HashtagOption } from "@/components/studio/hashtag-picker";
import { BulkDeleteBar, runBulkDelete } from "@/components/studio/selection";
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
  slug: string;
  category: { name: string };
  image: string | null;
};

const COLS_STORAGE_KEY = "pn-admin-products-cols-v2";

const PRODUCT_COLUMNS = [
  { id: "image", label: "Image" },
  { id: "name", label: "Produit", locked: true },
  { id: "description", label: "Description" },
  { id: "sku", label: "SKU" },
  { id: "category", label: "Rayon" },
  { id: "brand", label: "Marque" },
  { id: "price", label: "Prix" },
  { id: "discount", label: "Remise" },
  { id: "stock", label: "Stock" },
  { id: "isNew", label: "Nouveau" },
  { id: "status", label: "Statut" },
  { id: "hashtags", label: "Hashtags" },
  { id: "actions", label: "Actions", locked: true },
] as const satisfies readonly ColumnToggleOption[];

type ColId = (typeof PRODUCT_COLUMNS)[number]["id"];

const DEFAULT_VISIBLE: Record<ColId, boolean> = {
  image: true,
  name: true,
  description: false,
  sku: false,
  category: false,
  brand: true,
  price: true,
  discount: true,
  stock: true,
  isNew: false,
  status: false,
  hashtags: false,
  actions: true,
};

const SORTABLE_COLS = new Set<ColId>([
  "name",
  "description",
  "sku",
  "category",
  "brand",
  "price",
  "discount",
  "stock",
  "isNew",
  "status",
  "hashtags",
]);

function productThumb(row: Row) {
  return row.image || row.images?.[0]?.url || null;
}

export function AdminProductsGrid({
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
  const [viewing, setViewing] = useState<Row | null>(null);
  const [visible, setVisible] = useState<Record<ColId, boolean>>(DEFAULT_VISIBLE);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COLS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<Record<ColId, boolean>>;
      setVisible((prev) => {
        const next = { ...prev };
        for (const col of PRODUCT_COLUMNS) {
          if ("locked" in col && col.locked) {
            next[col.id] = true;
            continue;
          }
          if (typeof parsed[col.id] === "boolean") next[col.id] = parsed[col.id]!;
        }
        return next;
      });
    } catch {
      /* ignore */
    }
  }, []);

  const setColumnVisible = useCallback((id: string, next: boolean) => {
    setVisible((prev) => {
      const col = PRODUCT_COLUMNS.find((c) => c.id === id);
      if (!col || ("locked" in col && col.locked)) return prev;
      const updated = { ...prev, [id as ColId]: next };
      try {
        window.localStorage.setItem(COLS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        /* ignore */
      }
      return updated;
    });
  }, []);

  const resetColumns = useCallback(() => {
    setVisible(DEFAULT_VISIBLE);
    try {
      window.localStorage.removeItem(COLS_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const show = useCallback((id: ColId) => visible[id] !== false, [visible]);

  const categoryOptions = categoriesForSelect(categories);
  const brandName = useCallback(
    (id: string | null) => (id ? brands.find((b) => b.id === id)?.name : null) ?? "—",
    [brands]
  );
  const pathById = useCallback(
    (id: string) => categoryPath(categories, id),
    [categories]
  );

  const searchFn = useCallback(
    (row: Row, q: string) => {
      return [
        row.name,
        row.description,
        row.sku,
        row.category.name,
        pathById(row.categoryId),
        brandName(row.brandId),
        ...(row.hashtags?.map((h) => h.name) ?? []),
      ].some((v) => normalizeSearch(v).includes(q));
    },
    [brandName, pathById]
  );

  const filterFn = useCallback(
    (row: Row, filters: Record<string, string>) => {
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
      if (filters.brand && row.brandId !== filters.brand) return false;
      if (filters.isNew === "yes" && !row.isNew) return false;
      if (filters.isNew === "no" && row.isNew) return false;
      if (filters.discount === "yes" && !(row.discount != null && Number(row.discount) > 0))
        return false;
      if (filters.discount === "no" && row.discount != null && Number(row.discount) > 0)
        return false;
      if (filters.hashtag) {
        if (!row.hashtags?.some((h) => h.id === filters.hashtag)) return false;
      }
      const price = unitPrice(row.price, row.discount);
      if (filters.priceMin) {
        const min = Number(filters.priceMin);
        if (!Number.isNaN(min) && price < min) return false;
      }
      if (filters.priceMax) {
        const max = Number(filters.priceMax);
        if (!Number.isNaN(max) && price > max) return false;
      }
      if (filters.stockMin) {
        const min = Number(filters.stockMin);
        if (!Number.isNaN(min) && row.stock < min) return false;
      }
      if (filters.stockMax) {
        const max = Number(filters.stockMax);
        if (!Number.isNaN(max) && row.stock > max) return false;
      }
      return true;
    },
    [categories, pathById]
  );

  const sortValue = useCallback(
    (row: Row, key: string) => {
      switch (key) {
        case "name":
          return row.name;
        case "description":
          return row.description || "";
        case "sku":
          return row.sku || "";
        case "category":
          return pathById(row.categoryId);
        case "brand":
          return brandName(row.brandId);
        case "price":
          return unitPrice(row.price, row.discount);
        case "discount":
          return row.discount == null ? 0 : Number(row.discount);
        case "stock":
          return row.stock;
        case "isNew":
          return row.isNew ? 1 : 0;
        case "status":
          return row.isPublished ? 1 : 0;
        case "hashtags":
          return row.hashtags?.map((h) => h.name).join(" ") || "";
        default:
          return null;
      }
    },
    [brandName, pathById]
  );

  const table = useTableQuery({
    data: products,
    searchFn,
    filterFn,
    sortValue,
    defaultSortKey: "name",
    defaultSortDir: "asc",
    pageSize: 10,
  });

  const headerColumns = useMemo((): StudioColumnDef[] => {
    const cols: StudioColumnDef[] = [];
    for (const col of PRODUCT_COLUMNS) {
      if (!show(col.id)) continue;
      if (col.id === "actions") {
        cols.push({ id: "actions", label: "" });
        continue;
      }
      const sortable = SORTABLE_COLS.has(col.id);
      cols.push({
        id: col.id,
        label: col.label,
        sortable,
        sortDir: sortable && table.sortKey === col.id ? table.sortDir : null,
        onSort: sortable ? () => table.toggleSort(col.id) : undefined,
      });
    }
    return cols;
  }, [show, table.sortKey, table.sortDir, table.toggleSort]);

  const advancedKeys = [
    "brand",
    "isNew",
    "discount",
    "hashtag",
    "priceMin",
    "priceMax",
    "stockMin",
    "stockMax",
  ] as const;
  const advancedActiveCount = advancedKeys.filter((k) => Boolean(table.filters[k])).length;

  const pageIds = useMemo(() => table.rows.map((r) => r.id), [table.rows]);
  const selection = useRowSelection(pageIds);

  const fieldClass =
    "h-10 w-full rounded-xl border border-border bg-card px-3 text-sm outline-none ring-ring focus:ring-1";

  return (
    <div>
      <StudioToolbar
        title="Produits"
        count={table.allTotal}
        addLabel="Nouveau"
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
      />
      <TableControls
        search={table.search}
        onSearch={table.setSearch}
        searchPlaceholder="Nom, SKU, rayon…"
        total={table.total}
        allTotal={table.allTotal}
        advancedActiveCount={advancedActiveCount}
        onResetAll={table.clearFilters}
        columns={{
          options: [...PRODUCT_COLUMNS],
          visible,
          onChange: setColumnVisible,
          onReset: resetColumns,
        }}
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
        advanced={
          <>
            <label className="space-y-1 text-xs text-muted-foreground">
              Marque
              <select
                className={fieldClass}
                value={table.filters.brand || ""}
                onChange={(e) => table.setFilter("brand", e.target.value)}
              >
                <option value="">Toutes</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Nouveau
              <select
                className={fieldClass}
                value={table.filters.isNew || ""}
                onChange={(e) => table.setFilter("isNew", e.target.value)}
              >
                <option value="">Tous</option>
                <option value="yes">Oui</option>
                <option value="no">Non</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Remise
              <select
                className={fieldClass}
                value={table.filters.discount || ""}
                onChange={(e) => table.setFilter("discount", e.target.value)}
              >
                <option value="">Toutes</option>
                <option value="yes">Avec remise</option>
                <option value="no">Sans remise</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Hashtag
              <select
                className={fieldClass}
                value={table.filters.hashtag || ""}
                onChange={(e) => table.setFilter("hashtag", e.target.value)}
              >
                <option value="">Tous</option>
                {hashtags.map((h) => (
                  <option key={h.id} value={h.id}>
                    #{h.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Prix min (DH)
              <input
                type="number"
                min={0}
                step="1"
                className={fieldClass}
                value={table.filters.priceMin || ""}
                onChange={(e) => table.setFilter("priceMin", e.target.value)}
                placeholder="0"
              />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Prix max (DH)
              <input
                type="number"
                min={0}
                step="1"
                className={fieldClass}
                value={table.filters.priceMax || ""}
                onChange={(e) => table.setFilter("priceMax", e.target.value)}
                placeholder="∞"
              />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Stock min
              <input
                type="number"
                min={0}
                step="1"
                className={fieldClass}
                value={table.filters.stockMin || ""}
                onChange={(e) => table.setFilter("stockMin", e.target.value)}
                placeholder="0"
              />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Stock max
              <input
                type="number"
                min={0}
                step="1"
                className={fieldClass}
                value={table.filters.stockMax || ""}
                onChange={(e) => table.setFilter("stockMax", e.target.value)}
                placeholder="∞"
              />
            </label>
          </>
        }
      />
      <BulkDeleteBar
        selectedIds={selection.selectedIds}
        onClear={selection.clear}
        noun="produit"
        title="Supprimer les produits ?"
        description="Les produits déjà vendus (liés à une commande) quittent la liste ; l’historique des commandes est conservé."
        onDelete={async (ids) => {
          const outcome = await runBulkDelete(ids, deleteProduct);
          if (outcome.archived && outcome.archived > 0) {
            toast.message(
              `${outcome.archived} retiré${outcome.archived > 1 ? "s" : ""} de la liste (liés à des commandes)`
            );
          }
        }}
      />
      <StudioGrid
        columns={headerColumns}
        empty="Aucun produit."
        selection={{ state: selection.pageState, onTogglePage: selection.togglePage }}
      >
        {table.rows.map((p) => {
          const selected = selection.isSelected(p.id);
          const thumb = productThumb(p);
          return (
            <tr key={p.id} className={studioRowClass(selected)}>
              <StudioCell className="w-12 px-3">
                <StudioRowCheck
                  checked={selected}
                  onChange={() => selection.toggle(p.id)}
                  label={`Sélectionner ${p.name}`}
                />
              </StudioCell>
              {show("image") ? (
                <StudioCell className="w-16 px-3">
                  <div className="relative h-11 w-11 overflow-hidden rounded-lg bg-secondary">
                    {thumb ? (
                      <Image
                        src={thumb}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="44px"
                      />
                    ) : null}
                  </div>
                </StudioCell>
              ) : null}
              {show("name") ? (
                <StudioCell>
                  <p className="font-medium">{p.name}</p>
                </StudioCell>
              ) : null}
              {show("description") ? (
                <StudioCell>
                  <p className="max-w-[18rem] line-clamp-2 text-xs text-muted-foreground">
                    {p.description?.trim() || "—"}
                  </p>
                </StudioCell>
              ) : null}
              {show("sku") ? (
                <StudioCell>
                  <span className="text-xs text-muted-foreground">{p.sku || "—"}</span>
                </StudioCell>
              ) : null}
              {show("category") ? (
                <StudioCell>
                  <p className="max-w-[14rem] truncate text-sm">{pathById(p.categoryId)}</p>
                </StudioCell>
              ) : null}
              {show("brand") ? (
                <StudioCell>
                  <span className="text-sm">{brandName(p.brandId)}</span>
                </StudioCell>
              ) : null}
              {show("price") ? (
                <StudioCell>{formatDh(unitPrice(p.price, p.discount))}</StudioCell>
              ) : null}
              {show("discount") ? (
                <StudioCell>
                  {p.discount != null && Number(p.discount) > 0
                    ? `${Number(p.discount)}%`
                    : "—"}
                </StudioCell>
              ) : null}
              {show("stock") ? <StudioCell>{p.stock}</StudioCell> : null}
              {show("isNew") ? (
                <StudioCell>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                    {p.isNew ? "Oui" : "Non"}
                  </span>
                </StudioCell>
              ) : null}
              {show("status") ? (
                <StudioCell>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                    {p.isPublished ? "Publié" : "Masqué"}
                  </span>
                </StudioCell>
              ) : null}
              {show("hashtags") ? (
                <StudioCell>
                  <p className="max-w-[12rem] truncate text-xs text-muted-foreground">
                    {p.hashtags?.length
                      ? p.hashtags.map((h) => `#${h.name}`).join(" ")
                      : "—"}
                  </p>
                </StudioCell>
              ) : null}
              {show("actions") ? (
                <StudioCell>
                  <RowActionsMenu
                    items={[
                      {
                        type: "button",
                        label: "Voir",
                        icon: Eye,
                        onSelect: () => setViewing(p),
                      },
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
                        onDelete: async () => {
                          await deleteProduct(p.id);
                          selection.clear();
                        },
                      },
                    ]}
                  />
                </StudioCell>
              ) : null}
            </tr>
          );
        })}
      </StudioGrid>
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

      <StudioModal
        open={Boolean(viewing)}
        onOpenChange={(next) => {
          if (!next) setViewing(null);
        }}
        title={viewing?.name || "Produit"}
        description="Aperçu catalogue"
        wide
      >
        {viewing ? (
          <ProductPreview
            product={viewing}
            brand={brandName(viewing.brandId)}
            category={pathById(viewing.categoryId)}
            onEdit={() => {
              setEditing(viewing);
              setViewing(null);
              setOpen(true);
            }}
          />
        ) : null}
      </StudioModal>
    </div>
  );
}

function ProductPreview({
  product,
  brand,
  category,
  onEdit,
}: {
  product: Row;
  brand: string;
  category: string;
  onEdit: () => void;
}) {
  const thumb = productThumb(product);
  const gallery = product.images?.length
    ? product.images.map((img) => img.url)
    : thumb
      ? [thumb]
      : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative mx-auto h-40 w-40 shrink-0 overflow-hidden rounded-2xl bg-secondary sm:mx-0">
          {gallery[0] ? (
            <Image src={gallery[0]} alt="" fill className="object-cover" sizes="160px" />
          ) : null}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm text-muted-foreground">{category}</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Prix</dt>
              <dd className="font-medium">
                {formatDh(unitPrice(product.price, product.discount))}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Stock</dt>
              <dd className="font-medium">{product.stock}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">SKU</dt>
              <dd className="font-medium">{product.sku || "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Marque</dt>
              <dd className="font-medium">{brand}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Remise</dt>
              <dd className="font-medium">
                {product.discount != null && Number(product.discount) > 0
                  ? `${Number(product.discount)}%`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">Statut</dt>
              <dd className="font-medium">
                {product.isPublished ? "Publié" : "Masqué"}
                {product.isNew ? " · Nouveau" : ""}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {product.description?.trim() ? (
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-wide text-muted-foreground">
            Description
          </p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {product.description}
          </p>
        </div>
      ) : null}

      {product.hashtags?.length ? (
        <div className="flex flex-wrap gap-1.5">
          {product.hashtags.map((h) => (
            <span
              key={h.id}
              className="rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground"
            >
              #{h.name}
            </span>
          ))}
        </div>
      ) : null}

      {gallery.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {gallery.map((url) => (
            <div
              key={url}
              className="relative h-14 w-14 overflow-hidden rounded-xl bg-secondary"
            >
              <Image src={url} alt="" fill className="object-cover" sizes="56px" />
            </div>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        onClick={onEdit}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
      >
        <Pencil className="h-4 w-4" />
        Éditer
      </button>
    </div>
  );
}
