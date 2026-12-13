"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { placeOrder } from "@/lib/actions/order";
import { MOROCCO_CITIES } from "@/lib/constants";
import { Button } from "@/components/ui/button";

export function CheckoutForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <form
      className="mt-8 grid gap-4"
      action={(fd) =>
        start(async () => {
          const state = await placeOrder({}, fd);
          if (state.error) setError(state.error);
          if (state.orderId) router.push(`/checkout/success?id=${state.orderId}`);
        })
      }
    >
      <label className="grid gap-1 text-sm">
        Nom complet
        <input name="fullName" required className="h-11 rounded-xl border bg-card px-3" />
      </label>
      <label className="grid gap-1 text-sm">
        Téléphone
        <input name="telephone" required placeholder="06…" className="h-11 rounded-xl border bg-card px-3" />
      </label>
      <label className="grid gap-1 text-sm">
        Email
        <input name="email" type="email" required className="h-11 rounded-xl border bg-card px-3" />
      </label>
      <label className="grid gap-1 text-sm">
        Ville
        <select name="city" defaultValue="Tétouan" className="h-11 rounded-xl border bg-card px-3">
          {MOROCCO_CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        Adresse
        <textarea name="address" required rows={3} className="rounded-xl border bg-card px-3 py-2" />
      </label>
      <fieldset className="grid gap-2 rounded-xl border p-3 text-sm">
        <legend className="px-1">Paiement</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="paymentMethod" value="cod" defaultChecked />
          Paiement à la livraison
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="paymentMethod" value="transfer" />
          Virement (on vous envoie le RIB)
        </label>
      </fieldset>
      <label className="grid gap-1 text-sm">
        Note (optionnel)
        <textarea name="notes" rows={2} className="rounded-xl border bg-card px-3 py-2" />
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button className="w-full" disabled={pending}>
        {pending ? "Envoi…" : "Confirmer la commande (COD)"}
      </Button>
    </form>
  );
}
