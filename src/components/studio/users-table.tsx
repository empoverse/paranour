"use client";

import { useCallback, useMemo, useState } from "react";
import { Briefcase, Pencil, Shield, UserRound } from "lucide-react";
import { deleteUser } from "@/lib/actions/admin";
import { ADMIN_PERMISSIONS, isStudioRole, ROLE_LABEL } from "@/lib/permissions";
import {
  DataTable,
  TableToolbar,
  Td,
  TableRowCheckbox,
  selectableRowClass,
} from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { UserForm, type UserFormValue } from "@/components/studio/user-form";
import { BulkDeleteBar, runBulkDelete } from "@/components/studio/selection";
import { RowActionsMenu } from "@/components/studio/row-actions-menu";
import { useRowSelection } from "@/hooks/use-row-selection";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";
import { cn } from "@/lib/utils";

type Row = UserFormValue & {
  createdAt: string | Date;
  _count: { orders: number };
};

function permissionSummary(role: string, permissions: string[]) {
  if (!isStudioRole(role)) return "—";
  if (permissions.length === 0 || permissions.includes("all")) return "Accès complet";
  const labels = ADMIN_PERMISSIONS.filter((p) => permissions.includes(p.key) && p.key !== "all").map(
    (p) => p.label
  );
  return labels.length ? labels.join(", ") : "Accès complet";
}

function RoleIcon({ role }: { role: string }) {
  if (role === "admin") return <Shield className="h-4 w-4" />;
  if (role === "commercial") return <Briefcase className="h-4 w-4" />;
  return <UserRound className="h-4 w-4" />;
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
  const pageIds = useMemo(
    () => table.rows.filter((r) => r.id !== currentUserId).map((r) => r.id),
    [table.rows, currentUserId]
  );
  const selection = useRowSelection(pageIds);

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
              { value: "admin", label: ROLE_LABEL.admin },
              { value: "commercial", label: ROLE_LABEL.commercial },
              { value: "user", label: ROLE_LABEL.user },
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
      <BulkDeleteBar
        selectedIds={selection.selectedIds}
        onClear={selection.clear}
        noun="compte"
        title="Supprimer les comptes ?"
        onDelete={(ids) =>
          runBulkDelete(
            ids.filter((id) => id !== currentUserId),
            deleteUser
          )
        }
      />
      <DataTable
        columns={["Compte", "Rôle", "Permissions", "Commandes", ""]}
        empty="Aucun utilisateur."
        selection={{ state: selection.pageState, onTogglePage: selection.togglePage }}
      >
        {table.rows.map((u) => {
          const isSelf = u.id === currentUserId;
          const selected = selection.isSelected(u.id);
          return (
            <tr key={u.id} className={selectableRowClass(selected)}>
              <Td className="w-12 px-3">
                {!isSelf ? (
                  <TableRowCheckbox
                    checked={selected}
                    onChange={() => selection.toggle(u.id)}
                    label={`Sélectionner ${u.email}`}
                  />
                ) : null}
              </Td>
              <Td>
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                      isStudioRole(u.role)
                        ? "bg-primary/15 text-primary"
                        : "bg-secondary text-muted-foreground"
                    )}
                  >
                    <RoleIcon role={u.role} />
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
                <RowActionsMenu
                  items={[
                    {
                      type: "button",
                      label: "Éditer",
                      icon: Pencil,
                      onSelect: () => {
                        setEditing(u);
                        setOpen(true);
                      },
                    },
                    ...(isSelf
                      ? []
                      : [
                          { type: "separator" as const },
                          {
                            type: "delete" as const,
                            title: "Supprimer le compte ?",
                            description:
                              u._count.orders > 0
                                ? `${u.email} a des commandes — le compte sera désactivé.`
                                : `${u.email} sera définitivement supprimé.`,
                            onDelete: () => deleteUser(u.id),
                          },
                        ]),
                  ]}
                />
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
