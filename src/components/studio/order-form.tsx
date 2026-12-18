"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveOrder } from "@/lib/actions/admin";
import { MOROCCO_CITIES, ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/constants";
import { formatDh, unitPrice } from "@/lib/money";
import { Button } from "@/components/ui/button";

export type OrderProductOption = {
  id: string;
  name: string;
  price: number;
  discount: number | null;
  stock: number;
};

export type OrderFormLine = {
  productId: string;
  quantity: number;
};

export type OrderFormValue = {
  id: string;
  status: string;
  paymentMethod: string;
  notes: string | null;
  userId: string | null;
  shipping: {
    fullName: string;
    address: string;
    telephone: string;
    city: string;
    email: string;
  };
  products: { productId: string; quantity: number; name: string; unitPrice: number }[];
};

type LineState = { key: string; productId: string; quantity: number };

export function OrderForm({
  order,
  products,
  onSuccess,
}: {
  order?: OrderFormValue;
  products: OrderProductOption[];
  onSuccess?: () => void;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const lineKey = useRef(0);
  const [lines, setLines] = useState<LineState[]>(() =>
    order?.products.length
      ? order.products.map((p, i) => ({
          key: `${p.productId}-${i}`,
          productId: p.productId,
          quantity: p.quantity,
        }))
      : [{ key: `line-${lineKey.current++}`, productId: "", quantity: 1 }]
  );

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const subtotal = lines.reduce((sum, line) => {
    const product = byId.get(line.productId);
    if (!product) return sum;
    return sum + unitPrice(product.price, product.discount) * Math.max(1, line.quantity || 0);
  }, 0);

  return (
    <form
      className="grid gap-4"
      action={(fd) =>
        start(async () => {
          try {
            if (order) fd.set("id", order.id);
            for (const line of lines) {
              if (!line.productId) continue;
              fd.append("lineProductId", line.productId);
              fd.append("lineQuantity", String(Math.max(1, line.quantity || 1)));
            }
            await saveOrder(fd);
            toast.success(order ? "Commande mise à jour" : "Commande créée");
            router.refresh();
            onSuccess?.();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Erreur");
          }
        })
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 sm:col-span-2">
          <span className="text-xs text-muted-foreground">Nom client</span>
          <input
            name="fullName"
            required
            defaultValue={order?.shipping.fullName}
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">Téléphone</span>
          <input
            name="telephone"
            required
            defaultValue={order?.shipping.telephone}
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">Email</span>
          <input
            name="email"
            type="email"
            required
            defaultValue={order?.shipping.email}
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">Ville</span>
          <select
            name="city"
            defaultValue={order?.shipping.city || "Tétouan"}
            className="h-11 rounded-xl border border-border bg-card px-3"
          >
            {order?.shipping.city &&
              !(MOROCCO_CITIES as readonly string[]).includes(order.shipping.city) && (
                <option value={order.shipping.city}>{order.shipping.city}</option>
              )}
            {MOROCCO_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">Paiement</span>
          <select
            name="paymentMethod"
            defaultValue={order?.paymentMethod || "cod"}
            className="h-11 rounded-xl border border-border bg-card px-3"
          >
            {Object.entries(PAYMENT_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 sm:col-span-2">
          <span className="text-xs text-muted-foreground">Adresse</span>
          <textarea
            name="address"
            required
            rows={2}
            defaultValue={order?.shipping.address}
            className="rounded-xl border border-border bg-card px-3 py-2"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">Statut</span>
          <select
            name="status"
            defaultValue={order?.status || "pending"}
            className="h-11 rounded-xl border border-border bg-card px-3"
          >
            {Object.entries(ORDER_STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">Notes</span>
          <input
            name="notes"
            defaultValue={order?.notes || ""}
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
        </label>
      </div>

      <div className="grid gap-2 rounded-2xl border border-border p-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Articles</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() =>
              setLines((prev) => [
                ...prev,
                { key: `line-${lineKey.current++}`, productId: "", quantity: 1 },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Ligne
          </Button>
        </div>
        {lines.map((line, index) => {
          const product = byId.get(line.productId);
          return (
            <div key={line.key} className="grid gap-2 sm:grid-cols-[1fr_5.5rem_auto]">
              <select
                value={line.productId}
                onChange={(e) =>
                  setLines((prev) =>
                    prev.map((l, i) => (i === index ? { ...l, productId: e.target.value } : l))
                  )
                }
                required
                className="h-11 rounded-xl border border-border bg-card px-3 text-sm"
              >
                <option value="">Produit</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {formatDh(unitPrice(p.price, p.discount))}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={line.quantity}
                onChange={(e) =>
                  setLines((prev) =>
                    prev.map((l, i) =>
                      i === index ? { ...l, quantity: Number(e.target.value) || 1 } : l
                    )
                  )
                }
                className="h-11 rounded-xl border border-border bg-card px-3"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-11 text-destructive"
                disabled={lines.length <= 1}
                onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              {product && (
                <p className="sm:col-span-3 text-[11px] text-muted-foreground">
                  Ligne: {formatDh(unitPrice(product.price, product.discount) * line.quantity)}
                  {product.stock <= 5 ? ` · stock ${product.stock}` : ""}
                </p>
              )}
            </div>
          );
        })}
        <p className="text-right text-sm font-medium">Sous-total: {formatDh(subtotal)}</p>
      </div>

      <Button type="submit" disabled={pending} className="w-full rounded-full">
        {pending ? "Enregistrement…" : order ? "Enregistrer" : "Créer la commande"}
      </Button>
    </form>
  );
}
