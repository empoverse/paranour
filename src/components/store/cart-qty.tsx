"use client";

import { useTransition } from "react";
import { removeFromCart, setCartQty } from "@/lib/actions/cart";
import { notifyCartChanged } from "./cart-badge";

export function CartQty({ id, qty }: { id: string; qty: number }) {
  const [pending, start] = useTransition();

  function run(fn: () => Promise<unknown>) {
    start(async () => {
      await fn();
      notifyCartChanged();
    });
  }

  return (
    <div className="mt-2 flex items-center gap-2">
      <button
        className="h-8 w-8 rounded-full border"
        disabled={pending}
        onClick={() => run(() => setCartQty(id, qty - 1))}
      >
        −
      </button>
      <span className="w-6 text-center text-sm">{qty}</span>
      <button
        className="h-8 w-8 rounded-full border"
        disabled={pending}
        onClick={() => run(() => setCartQty(id, qty + 1))}
      >
        +
      </button>
      <button
        className="ml-2 text-xs text-muted-foreground underline"
        onClick={() => run(() => removeFromCart(id))}
      >
        Retirer
      </button>
    </div>
  );
}
