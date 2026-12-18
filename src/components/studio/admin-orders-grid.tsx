"use client";

import { useCallback, useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { formatDh } from "@/lib/money";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/constants";
import { deleteOrder } from "@/lib/actions/admin";
import {
  StudioGrid,
  StudioToolbar,
  StudioCell,
  StudioRowCheck,
  studioRowClass,
} from "@/components/studio/admin-grid";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import {
  OrderForm,
  type OrderFormValue,
  type OrderProductOption,
} from "@/components/studio/order-form";
import { BulkDeleteBar, runBulkDelete } from "@/components/studio/selection";
import { RowActionsMenu } from "@/components/studio/row-actions-menu";
import { useRowSelection } from "@/hooks/use-row-selection";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";

type OrderRow = OrderFormValue & {
  total: number;
  createdAt: string | Date;
  products: (OrderFormValue["products"][number] & { id: string })[];
};

export function AdminOrdersGrid({
  orders,
  products,
}: {
  orders: OrderRow[];
  products: OrderProductOption[];
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<OrderRow | null>(null);

  const searchFn = useCallback(
    (row: OrderRow, q: string) =>
      [row.shipping.fullName, row.shipping.city, row.shipping.telephone, row.id].some((v) =>
        normalizeSearch(v).includes(q)
      ),
    []
  );
  const filterFn = useCallback((row: OrderRow, filters: Record<string, string>) => {
    if (filters.status && row.status !== filters.status) return false;
    if (filters.payment && row.paymentMethod !== filters.payment) return false;
    return true;
  }, []);

  const table = useTableQuery({ data: orders, searchFn, filterFn, pageSize: 10 });
  const pageIds = useMemo(() => table.rows.map((r) => r.id), [table.rows]);
  const selection = useRowSelection(pageIds);

  return (
    <div>
      <StudioToolbar
        title="Commandes"
        count={table.allTotal}
        addLabel="Nouvelle"
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
      />
      <TableControls
        search={table.search}
        onSearch={table.setSearch}
        searchPlaceholder="Client, ville, téléphone, réf…"
        total={table.total}
        allTotal={table.allTotal}
        filters={[
          {
            key: "status",
            label: "Statut",
            value: table.filters.status || "",
            onChange: (v) => table.setFilter("status", v),
            options: Object.entries(ORDER_STATUS_LABEL).map(([value, label]) => ({ value, label })),
          },
          {
            key: "payment",
            label: "Paiement",
            value: table.filters.payment || "",
            onChange: (v) => table.setFilter("payment", v),
            options: Object.entries(PAYMENT_LABEL).map(([value, label]) => ({ value, label })),
          },
        ]}
      />
      <BulkDeleteBar
        selectedIds={selection.selectedIds}
        onClear={selection.clear}
        noun="commande"
        title="Supprimer les commandes ?"
        onDelete={(ids) => runBulkDelete(ids, deleteOrder)}
      />
      <StudioGrid
        columns={["Client", "Ville", "Total", "Paiement", "Statut", ""]}
        empty="Aucune commande."
        selection={{ state: selection.pageState, onTogglePage: selection.togglePage }}
      >
        {table.rows.map((o) => {
          const selected = selection.isSelected(o.id);
          return (
            <tr key={o.id} className={studioRowClass(selected)}>
              <StudioCell className="w-12 px-3">
                <StudioRowCheck
                  checked={selected}
                  onChange={() => selection.toggle(o.id)}
                  label={`Sélectionner ${o.shipping.fullName}`}
                />
              </StudioCell>
              <StudioCell>
                <p className="font-medium">{o.shipping.fullName}</p>
                <p className="text-[11px] text-muted-foreground">{o.shipping.telephone}</p>
              </StudioCell>
              <StudioCell>{o.shipping.city}</StudioCell>
              <StudioCell>
                {formatDh(o.total)}
                <span className="ml-1 text-[11px] text-muted-foreground">{o.products.length} art.</span>
              </StudioCell>
              <StudioCell>{PAYMENT_LABEL[o.paymentMethod] ?? o.paymentMethod}</StudioCell>
              <StudioCell>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                  {ORDER_STATUS_LABEL[o.status] ?? o.status}
                </span>
              </StudioCell>
              <StudioCell>
                <RowActionsMenu
                  items={[
                    { type: "link", label: "Voir", href: `/admin/orders/${o.id}` },
                    {
                      type: "button",
                      label: "Éditer",
                      icon: Pencil,
                      onSelect: () => {
                        setEditing(o);
                        setOpen(true);
                      },
                    },
                    { type: "separator" },
                    {
                      type: "delete",
                      title: "Supprimer la commande ?",
                      description: `${o.shipping.fullName} · ${formatDh(o.total)}`,
                      onDelete: async () => {
                        await deleteOrder(o.id);
                        selection.clear();
                      },
                    },
                  ]}
                />
              </StudioCell>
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
        title={editing ? "Éditer la commande" : "Nouvelle commande"}
        description="Client, articles, paiement et statut."
        wide
      >
        <OrderForm
          key={editing?.id || "new"}
          order={editing || undefined}
          products={products}
          onSuccess={() => setOpen(false)}
        />
      </StudioModal>
    </div>
  );
}
