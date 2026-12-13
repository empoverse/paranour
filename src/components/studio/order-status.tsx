"use client";

import { OrderStatus } from "@prisma/client";
import { updateOrderStatus } from "@/lib/actions/admin";
import { useTransition } from "react";
import { toast } from "sonner";

const labels: Record<OrderStatus, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  preparing: "Préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

export function OrderStatusSelect({ id, value }: { id: string; value: OrderStatus }) {
  const [pending, start] = useTransition();
  return (
    <select
      defaultValue={value}
      disabled={pending}
      className="h-11 w-full rounded-xl border border-border bg-card px-3"
      onChange={(e) =>
        start(async () => {
          try {
            await updateOrderStatus(id, e.target.value as OrderStatus);
            toast.success("Statut mis à jour");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Erreur");
          }
        })
      }
    >
      {Object.entries(labels).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
