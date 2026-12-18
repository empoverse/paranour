"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { deleteOrder } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { StudioModal } from "@/components/studio/studio-modal";
import {
  OrderForm,
  type OrderFormValue,
  type OrderProductOption,
} from "@/components/studio/order-form";
import { DeleteButton } from "@/components/studio/delete-button";

export function OrderEditPanel({
  order,
  products,
}: {
  order: OrderFormValue;
  products: OrderProductOption[];
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="rounded-full"
        onClick={() => setOpen(true)}
      >
        <Pencil className="h-3.5 w-3.5" />
        Éditer
      </Button>
      <DeleteButton
        title="Supprimer la commande ?"
        description={`${order.shipping.fullName}`}
        className="rounded-full border border-destructive/30 px-4 py-2 text-sm text-destructive"
        onDelete={async () => {
          await deleteOrder(order.id);
          router.push("/admin/orders");
          router.refresh();
        }}
      />
      <StudioModal
        open={open}
        onOpenChange={setOpen}
        title="Éditer la commande"
        description="Client, articles, paiement et statut."
        wide
      >
        <OrderForm
          order={order}
          products={products}
          onSuccess={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      </StudioModal>
    </>
  );
}
