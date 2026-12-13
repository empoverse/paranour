"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { ShoppingBag } from "lucide-react";
import { addToCart } from "@/lib/actions/cart";
import { Button } from "@/components/ui/button";
import { notifyCartChanged } from "./cart-badge";

export function AddToCart({
  productId,
  disabled,
  label = "Ajouter",
}: {
  productId: string;
  disabled?: boolean;
  label?: string;
}) {
  const [pending, start] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      disabled={disabled || pending}
      onClick={() =>
        start(async () => {
          try {
            await addToCart(productId, 1);
            notifyCartChanged();
            toast.success("Ajouté au panier");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Impossible d'ajouter");
          }
        })
      }
    >
      <ShoppingBag className="h-4 w-4" />
      {pending ? "…" : label}
    </Button>
  );
}
