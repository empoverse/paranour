import { redirect } from "next/navigation";
import { readCart } from "@/lib/cart";
import { getPrisma } from "@/lib/prisma";
import { formatDh, unitPrice } from "@/lib/money";
import { CheckoutForm } from "@/components/store/checkout-form";
import { STORE } from "@/lib/constants";

export const metadata = { title: "Commande" };

export default async function CheckoutPage() {
  const lines = await readCart();
  if (!lines.length) redirect("/cart");
  const products = await getPrisma().product.findMany({
    where: { id: { in: lines.map((l) => l.id) }, deletedAt: null },
  });
  const subtotal = lines.reduce((sum, line) => {
    const p = products.find((x) => x.id === line.id);
    return p ? sum + unitPrice(p.price, p.discount) * line.qty : sum;
  }, 0);

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10 lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <h1 className="display text-4xl">Livraison</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Paiement à la livraison à {STORE.name}. Nous confirmons par WhatsApp.
        </p>
        <CheckoutForm />
      </div>
      <aside className="h-fit rounded-2xl border bg-card p-5">
        <p className="font-medium">Récapitulatif</p>
        <ul className="mt-4 space-y-2 text-sm">
          {lines.map((line) => {
            const p = products.find((x) => x.id === line.id);
            if (!p) return null;
            return (
              <li key={line.id} className="flex justify-between gap-2">
                <span>
                  {p.name} × {line.qty}
                </span>
                <span>{formatDh(unitPrice(p.price, p.discount) * line.qty)}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 flex justify-between border-t pt-4 font-semibold">
          <span>Total</span>
          <span>{formatDh(subtotal)}</span>
        </p>
      </aside>
    </div>
  );
}
