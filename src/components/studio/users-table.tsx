"use client";

import { useCallback, useState } from "react";
import { Pencil, Shield, UserRound } from "lucide-react";
import { deleteUser } from "@/lib/actions/admin";
import { ADMIN_PERMISSIONS, ROLE_LABEL } from "@/lib/permissions";
import { DataTable, RowActions, TableToolbar, Td } from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { UserForm, type UserFormValue } from "@/components/studio/user-form";
import { DeleteButton } from "@/components/studio/delete-button";
import { Button } from "@/components/ui/button";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";
import { cn } from "@/lib/utils";

type Row = UserFormValue & {
  createdAt: string | Date;
  _count: { orders: number };
};

function permissionSummary(role: string, permissions: string[]) {
  if (role !== "admin") return "—";
  if (permissions.length === 0 || permissions.includes("all")) return "Accès complet";
  const labels = ADMIN_PERMISSIONS.filter((p) => permissions.includes(p.key) && p.key !== "all").map(
    (p) => p.label
  );
  return labels.length ? labels.join(", ") : "Accès complet";
}

export function UsersTable({
  users,
  currentUserId,
}: {
  users: Row[];
  currentUserId: string;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);

  const searchFn = useCallback(
    (row: Row, q: string) =>
      normalizeSearch(`${row.name || ""} ${row.email}`).includes(q),
    []
  );
  const filterFn = useCallback((row: Row, filters: Record<string, string>) => {
    if (filters.role && row.role !== filters.role) return false;
    if (filters.status === "active" && !row.active) return false;
    if (filters.status === "inactive" && row.active) return false;
    return true;
  }, []);

  const table = useTableQuery({ data: users, searchFn, filterFn, pageSize: 10 });

  return (
    <div>
      <TableToolbar
        title="Utilisateurs"
        count={table.allTotal}
        addLabel="Nouveau compte"
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
      />
      <TableControls
        search={table.search}
        onSearch={table.setSearch}
        searchPlaceholder="Nom ou email…"
        total={table.total}
        allTotal={table.allTotal}
        filters={[
          {
            key: "role",
            label: "Rôle",
            value: table.filters.role || "",
            onChange: (v) => table.setFilter("role", v),
            options: [
              { value: "admin", label: "Admin" },
              { value: "user", label: "Client" },
            ],
          },
          {
            key: "status",
            label: "Statut",
            value: table.filters.status || "",
            onChange: (v) => table.setFilter("status", v),
            options: [
              { value: "active", label: "Actifs" },
              { value: "inactive", label: "Désactivés" },
            ],
          },
        ]}
      />
      <DataTable columns={["Compte", "Rôle", "Permissions", "Commandes", ""]} empty="Aucun utilisateur.">
        {table.rows.map((u) => {
          const isSelf = u.id === currentUserId;
          return (
            <tr key={u.id} className="hover:bg-secondary/30">
              <Td>
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                      u.role === "admin" ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground"
                    )}
                  >
                    {u.role === "admin" ? (
                      <Shield className="h-4 w-4" />
                    ) : (
                      <UserRound className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {u.name || "Sans nom"}
                      {isSelf && (
                        <span className="ml-2 text-[10px] uppercase tracking-wide text-muted-foreground">
                          vous
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                    {!u.active && (
                      <p className="mt-0.5 text-[11px] text-destructive">Désactivé</p>
                    )}
                  </div>
                </div>
              </Td>
              <Td>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                  {ROLE_LABEL[u.role] ?? u.role}
                </span>
              </Td>
              <Td>
                <p className="max-w-[14rem] text-xs text-muted-foreground">
                  {permissionSummary(u.role, u.permissions)}
                </p>
              </Td>
              <Td>{u._count.orders}</Td>
              <Td>
                <RowActions>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(u);
                      setOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Éditer
                  </Button>
                  {!isSelf && (
                    <DeleteButton
                      title="Supprimer le compte ?"
                      description={
                        u._count.orders > 0
                          ? `${u.email} a des commandes — le compte sera désactivé.`
                          : `${u.email} sera définitivement supprimé.`
                      }
                      onDelete={deleteUser.bind(null, u.id)}
                    />
                  )}
                </RowActions>
              </Td>
            </tr>
          );
        })}
      </DataTable>
      <TablePagination
        page={table.page}
        pageCount={table.pageCount}
        pageSize={table.pageSize}
        total={table.total}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
      />

      <StudioModal
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Éditer le compte" : "Nouveau compte"}
      >
        <UserForm
          key={editing?.id || "new"}
          user={editing || undefined}
          onSuccess={() => setOpen(false)}
        />
      </StudioModal>
    </div>
  );
}
