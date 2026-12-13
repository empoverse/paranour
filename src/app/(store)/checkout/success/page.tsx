import Link from "next/link";
import { STORE } from "@/lib/constants";

export const metadata = { title: "Commande envoyée" };

export default function SuccessPage({ searchParams }: { searchParams: { id?: string } }) {
  const text = encodeURIComponent(
    `Bonjour ${STORE.name}, je viens de passer une commande${searchParams.id ? ` (${searchParams.id})` : ""}.`
  );
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="display text-4xl">Merci</h1>
      <p className="mt-4 text-muted-foreground">
        Votre commande est enregistrée. Nous vous contactons pour confirmer la livraison.
      </p>
      {searchParams.id && (
        <p className="mt-2 text-xs text-muted-foreground">Réf. {searchParams.id}</p>
      )}
      <div className="mt-8 flex flex-col gap-3">
        <a
          href={`${STORE.whatsapp}?text=${text}`}
          className="rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground"
          target="_blank"
          rel="noreferrer"
        >
          Confirmer sur WhatsApp
        </a>
        <Link href="/shop" className="text-sm text-muted-foreground">
          Continuer les achats
        </Link>
      </div>
    </div>
  );
}
