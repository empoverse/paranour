import Link from "next/link";
import { STORE } from "@/lib/constants";
import { BrandLogo } from "@/components/brand-logo";

export function StoreFooter() {
  return (
    <footer className="mt-16 border-t bg-secondary/40">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-3">
        <div>
          <BrandLogo />
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">{STORE.tagline}</p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-medium">Boutique</p>
          <div className="grid gap-2 text-muted-foreground">
            <Link href="/shop">Tous les produits</Link>
            <Link href="/services">Services</Link>
            <Link href="/cart">Panier</Link>
          </div>
        </div>
        <div className="text-sm text-muted-foreground">
          <p className="mb-3 font-medium text-foreground">Tétouan</p>
          <p>{STORE.address}</p>
          <a className="mt-2 block text-foreground" href={`tel:+${STORE.phoneE164}`}>
            {STORE.phoneDisplay}
          </a>
          <a className="block" href={`mailto:${STORE.email}`}>
            {STORE.email}
          </a>
          <a className="mt-3 inline-flex text-primary" href={STORE.whatsapp} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          <p className="mt-4 text-xs">
            Sur mobile : menu du navigateur → <span className="text-foreground">Installer l’application</span>{" "}
            (ou Partager → Sur l’écran d’accueil sur iPhone).
          </p>
        </div>
      </div>
      <p className="border-t py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {STORE.name}. Paiement à la livraison au Maroc.
      </p>
    </footer>
  );
}
