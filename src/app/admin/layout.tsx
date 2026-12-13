import { requireAdmin } from "@/lib/session";
import { AdminShell } from "@/components/studio/shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  return (
    <AdminShell permissions={session.user.permissions || []}>{children}</AdminShell>
  );
}
