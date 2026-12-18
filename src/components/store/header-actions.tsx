"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Sparkles } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { BrandLogo } from "@/components/brand-logo";
import { isStudioRole } from "@/lib/permissions";
import { CartBadge } from "./cart-badge";

type SessionUser = { role?: string | null };

export function HeaderActions() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null | "loading">("loading");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data: { user?: SessionUser | null }) => {
        if (!cancelled) setUser(data?.user ?? null);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isStudio = user !== "loading" && isStudioRole(user?.role);
  const accountHref = isStudio ? "/admin" : "/signin";
  const accountLabel =
    user === "loading" ? null : user ? (isStudio ? "Studio" : "Compte") : "Connexion";

  const mobileLinks = [
    { href: "/shop", label: "Boutique" },
    { href: "/services", label: "Services" },
    { href: "/contact", label: "Contact" },
    { href: "/cart", label: "Panier" },
    { href: "/signin", label: "Connexion" },
    ...(isStudio ? [{ href: "/admin", label: "Studio" }] : []),
  ];

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/ai-search"
        className="hidden rounded-full p-2 text-muted-foreground hover:bg-secondary sm:block"
        aria-label="Recherche IA"
      >
        <Sparkles className="h-5 w-5" />
      </Link>
      <CartBadge />
      {accountLabel && (
        <Link
          href={accountHref}
          className="hidden text-sm text-muted-foreground hover:text-foreground sm:block"
        >
          {accountLabel}
        </Link>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className="rounded-full p-2 hover:bg-secondary md:hidden" aria-label="Menu">
          <Menu className="h-5 w-5" />
        </SheetTrigger>
        <SheetContent side="right" className="w-72">
          <div className="mb-6">
            <BrandLogo />
          </div>
          <nav className="grid gap-4 text-lg">
            {mobileLinks.map((item) => (
              <SheetClose asChild key={item.href}>
                <Link href={item.href} onClick={() => setOpen(false)}>
                  {item.label}
                </Link>
              </SheetClose>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}
