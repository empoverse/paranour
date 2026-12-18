import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { hasPermission, isStudioRole, type AdminPermission } from "@/lib/permissions";

export async function auth() {
  return getServerSession(authOptions);
}

export async function requireAdmin() {
  const session = await auth();
  if (
    !session?.user?.id ||
    !isStudioRole(session.user.role) ||
    session.user.active === false
  ) {
    redirect("/signin?callbackUrl=/admin");
  }
  return session;
}

export async function requirePermission(permission: AdminPermission) {
  const session = await requireAdmin();
  if (!hasPermission(session.user, permission)) {
    redirect("/admin");
  }
  return session;
}
