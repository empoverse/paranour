"use client";

import { useCallback } from "react";
import Link from "next/link";
import { formatDh } from "@/lib/money";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/constants";
import { DataTable, TableToolbar, Td } from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";

type OrderRow = {
  id: string;
  total: number;
  status: string;
  paymentMethod: string;
  createdAt: string | Date;
  shipping: { fullName: string; city: string; telephone: string };
  products: { id: string }[];
};

export function OrdersTable({ orders }: { orders: OrderRow[] }) {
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

  return (
    <div>
      <TableToolbar title="Commandes" count={table.allTotal} />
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
      <DataTable
        columns={["Client", "Ville", "Total", "Paiement", "Statut", ""]}
        empty="Aucune commande."
      >
        {table.rows.map((o) => (
          <tr key={o.id} className="hover:bg-secondary/30">
            <Td>
              <p className="font-medium">{o.shipping.fullName}</p>
              <p className="text-[11px] text-muted-foreground">{o.shipping.telephone}</p>
            </Td>
            <Td>{o.shipping.city}</Td>
            <Td>
              {formatDh(o.total)}
              <span className="ml-1 text-[11px] text-muted-foreground">{o.products.length} art.</span>
            </Td>
            <Td>{PAYMENT_LABEL[o.paymentMethod] ?? o.paymentMethod}</Td>
            <Td>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                {ORDER_STATUS_LABEL[o.status] ?? o.status}
              </span>
            </Td>
            <Td>
              <Link href={`/admin/orders/${o.id}`} className="text-sm underline">
                Voir
              </Link>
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
    </div>
  );
}
