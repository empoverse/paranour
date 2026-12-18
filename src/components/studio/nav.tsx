"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Layers,
  Sparkles,
  Images,
  Menu,
  Store,
  ImageIcon,
  Tag,
  Megaphone,
  Newspaper,
  Hash,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SignOutButton } from "./sign-out-button";
import { hasPermission, type AdminPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  permission?: AdminPermission;
};

const primary: NavItem[] = [
  { href: "/admin", label: "Accueil", hint: "Vue d’ensemble", icon: LayoutDashboard },
  {
    href: "/admin/products",
    label: "Produits",
    hint: "Catalogue & stock",
    icon: Package,
    permission: "products",
  },
  {
    href: "/admin/orders",
    label: "Commandes",
    hint: "COD & livraisons",
    icon: ShoppingBag,
    permission: "orders",
  },
];

const more: NavItem[] = [
  {
    href: "/admin/categories",
    label: "Rayons",
    hint: "Catégories",
    icon: Layers,
    permission: "catalog",
  },
  {
    href: "/admin/content",
    label: "Visuels",
    hint: "Merchandising",
    icon: Images,
    permission: "merch",
  },
  {
    href: "/admin/services",
    label: "Services",
    hint: "Réservations",
    icon: Sparkles,
    permission: "services",
  },
  {
    href: "/admin/users",
    label: "Utilisateurs",
    hint: "Comptes & droits",
    icon: Users,
    permission: "users",
  },
];

const visuals: NavItem[] = [
  {
    href: "/admin/banners",
    label: "Bannières",
    hint: "Hero boutique",
    icon: ImageIcon,
    permission: "merch",
  },
  {
    href: "/admin/brands",
    label: "Marques",
    hint: "Labels",
    icon: Tag,
    permission: "catalog",
  },
  {
    href: "/admin/hashtags",
    label: "Hashtags",
    hint: "Tags",
    icon: Hash,
    permission: "catalog",
  },
  {
    href: "/admin/promotions",
    label: "Promotions",
    hint: "Offres",
    icon: Megaphone,
    permission: "merch",
  },
  {
    href: "/admin/publications",
    label: "Publications",
    hint: "Actualités",
    icon: Newspaper,
    permission: "merch",
  },
];

const visualRoots = ["/admin/content", ...visuals.map((v) => v.href)];

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/content") {
    return visualRoots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function canSee(item: NavItem, permissions: string[]) {
  if (!item.permission) return true;
  return hasPermission({ role: "admin", permissions }, item.permission);
}

function SideLink({
  item,
  active,
  collapsed,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-xl text-sm transition-colors",
        collapsed ? "justify-center px-2 py-2.5" : "px-3 py-2.5",
        active
          ? "bg-secondary text-foreground"
          : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {!collapsed ? <span className="truncate">{item.label}</span> : null}
    </Link>
  );
}

function SectionLabel({ children, collapsed }: { children: string; collapsed: boolean }) {
  if (collapsed) return null;
  return (
    <p className="mb-2 px-3 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
      {children}
    </p>
  );
}

export function StudioNav({
  variant,
  collapsed = false,
  permissions = [],
}: {
  variant: "side" | "bar";
  collapsed?: boolean;
  permissions?: string[];
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const visiblePrimary = primary.filter((item) => canSee(item, permissions));
  const visibleMore = more.filter((item) => canSee(item, permissions));
  const visibleVisuals = visuals.filter((item) => canSee(item, permissions));
  const moreActive = [...visibleMore, ...visibleVisuals].some((item) =>
    isActive(pathname, item.href)
  );
  const barItems = visiblePrimary.slice(0, 3);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  if (variant === "bar") {
    return (
      <nav className="border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-4">
          {barItems.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 py-2.5 text-[11px]",
                  active ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {active ? (
                  <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary" />
                ) : null}
                <Icon className="h-5 w-5" aria-hidden />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Ouvrir le menu"
                className={cn(
                  "relative flex flex-col items-center gap-1 py-2.5 text-[11px]",
                  moreActive || open ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {moreActive || open ? (
                  <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary" />
                ) : null}
                <Menu className="h-5 w-5" aria-hidden />
                <span>Menu</span>
              </button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="dark max-h-[85vh] overflow-y-auto rounded-t-3xl border-border bg-background pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-foreground"
            >
              <SheetHeader className="text-left">
                <SheetTitle className="display text-2xl">Menu Studio</SheetTitle>
              </SheetHeader>

              <div className="mt-5 grid grid-cols-2 gap-2">
                {[...visiblePrimary, ...visibleMore].map((item) => {
                  const active = isActive(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <SheetClose asChild key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "rounded-2xl border px-3 py-3",
                          active
                            ? "border-primary/40 bg-secondary text-foreground"
                            : "border-border bg-card text-foreground"
                        )}
                      >
                        <Icon className="mb-2 h-5 w-5 text-muted-foreground" aria-hidden />
                        <p className="text-sm font-medium leading-none">{item.label}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{item.hint}</p>
                      </Link>
                    </SheetClose>
                  );
                })}
              </div>

              {visibleVisuals.length > 0 ? (
                <div className="mt-5">
                  <p className="mb-2 px-1 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    Visuels
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {visibleVisuals.map((item) => {
                      const active =
                        pathname === item.href || pathname.startsWith(`${item.href}/`);
                      const Icon = item.icon;
                      return (
                        <SheetClose asChild key={item.href}>
                          <Link
                            href={item.href}
                            onClick={() => setOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "rounded-2xl border px-3 py-3",
                              active
                                ? "border-primary/40 bg-secondary text-foreground"
                                : "border-border bg-card text-foreground"
                            )}
                          >
                            <Icon className="mb-2 h-5 w-5 text-muted-foreground" aria-hidden />
                            <p className="text-sm font-medium leading-none">{item.label}</p>
                            <p className="mt-1 text-[11px] text-muted-foreground">{item.hint}</p>
                          </Link>
                        </SheetClose>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="mt-4 grid gap-1 border-t border-border pt-4">
                <SheetClose asChild>
                  <Link
                    href="/"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <Store className="h-4 w-4" aria-hidden />
                    Voir la boutique
                  </Link>
                </SheetClose>
                <SignOutButton />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    );
  }

  return (
    <nav
      className={cn(
        "flex flex-1 flex-col gap-5 overflow-y-auto pb-2",
        collapsed ? "px-2" : "px-3"
      )}
    >
      <div>
        <SectionLabel collapsed={collapsed}>Opérations</SectionLabel>
        <div className="grid gap-1">
          {visiblePrimary.map((item) => (
            <SideLink
              key={item.href}
              item={item}
              collapsed={collapsed}
              active={isActive(pathname, item.href)}
            />
          ))}
        </div>
      </div>

      {visibleMore.length > 0 ? (
        <div>
          <SectionLabel collapsed={collapsed}>Catalogue</SectionLabel>
          <div className="grid gap-1">
            {visibleMore.map((item) => (
              <SideLink
                key={item.href}
                item={item}
                collapsed={collapsed}
                active={isActive(pathname, item.href)}
              />
            ))}
          </div>
        </div>
      ) : null}

      {visibleVisuals.length > 0 ? (
        <div>
          <SectionLabel collapsed={collapsed}>Visuels</SectionLabel>
          <div className="grid gap-1">
            {visibleVisuals.map((item) => (
              <SideLink
                key={item.href}
                item={item}
                collapsed={collapsed}
                active={pathname === item.href || pathname.startsWith(`${item.href}/`)}
              />
            ))}
          </div>
        </div>
      ) : null}

      {!collapsed ? (
        <div className="mt-auto border-t border-border pt-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <Store className="h-4 w-4" aria-hidden />
            Boutique
          </Link>
        </div>
      ) : null}
    </nav>
  );
}
