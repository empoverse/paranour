import { getPrisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { UsersTable } from "@/components/studio/users-table";

export const metadata = { title: "Utilisateurs" };

export default async function UsersPage() {
  const session = await requirePermission("users");
  const users = await getPrisma().user.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      active: true,
      permissions: true,
      createdAt: true,
      _count: { select: { orders: true } },
    },
  });

  return (
    <UsersTable
      currentUserId={session.user.id}
      users={users.map((u) => ({
        ...u,
        role: u.role as "user" | "admin" | "commercial",
      }))}
    />
  );
}
