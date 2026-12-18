export const ADMIN_PERMISSIONS = [
  { key: "all", label: "Accès complet", hint: "Toutes les sections Studio" },
  { key: "products", label: "Produits", hint: "Catalogue & stock" },
  { key: "orders", label: "Commandes", hint: "COD & livraisons" },
  { key: "catalog", label: "Catalogue", hint: "Rayons & marques" },
  { key: "merch", label: "Visuels", hint: "Bannières, promos, publications" },
  { key: "services", label: "Services", hint: "Réservations" },
  { key: "users", label: "Utilisateurs", hint: "Comptes & permissions" },
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number]["key"];

export const STUDIO_ROLES = ["admin", "commercial"] as const;
export type StudioRole = (typeof STUDIO_ROLES)[number];

export const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  commercial: "Commercial",
  user: "Client",
};

export function isStudioRole(role?: string | null): role is StudioRole {
  return role === "admin" || role === "commercial";
}

export function normalizePermissions(raw: string[]): AdminPermission[] {
  const allowed = new Set(ADMIN_PERMISSIONS.map((p) => p.key));
  const next = Array.from(new Set(raw.filter((p): p is AdminPermission => allowed.has(p as AdminPermission))));
  if (next.includes("all")) return ["all"];
  return next;
}

export function hasPermission(
  user: { role?: string | null; permissions?: string[] | null },
  permission: AdminPermission
) {
  if (!isStudioRole(user.role)) return false;
  const perms = user.permissions ?? [];
  if (perms.length === 0 || perms.includes("all")) return true;
  if (permission === "all") return false;
  return perms.includes(permission);
}

export function permissionForPath(pathname: string): AdminPermission | null {
  if (!pathname.startsWith("/admin")) return null;
  if (pathname === "/admin" || pathname === "/admin/") return null;
  if (pathname.startsWith("/admin/users")) return "users";
  if (pathname.startsWith("/admin/products")) return "products";
  if (pathname.startsWith("/admin/orders")) return "orders";
  if (
    pathname.startsWith("/admin/categories") ||
    pathname.startsWith("/admin/brands") ||
    pathname.startsWith("/admin/hashtags")
  ) {
    return "catalog";
  }
  if (
    pathname.startsWith("/admin/content") ||
    pathname.startsWith("/admin/banners") ||
    pathname.startsWith("/admin/promotions") ||
    pathname.startsWith("/admin/publications")
  ) {
    return "merch";
  }
  if (pathname.startsWith("/admin/services")) return "services";
  return null;
}
