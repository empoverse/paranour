"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { formatDh } from "@/lib/money";
import { deleteService, saveService, validateReservation } from "@/lib/actions/admin";
import {
  DataTable,
  TableToolbar,
  Td,
  TableRowCheckbox,
  selectableRowClass,
} from "@/components/studio/data-table";
import { TableControls, TablePagination } from "@/components/studio/table-controls";
import { StudioModal } from "@/components/studio/studio-modal";
import { BulkDeleteBar } from "@/components/studio/selection";
import { RowActionsMenu } from "@/components/studio/row-actions-menu";
import { ImageInput, type ExistingImage } from "@/components/studio/image-input";
import { Button } from "@/components/ui/button";
import { useRowSelection } from "@/hooks/use-row-selection";
import { normalizeSearch, useTableQuery } from "@/hooks/use-table-query";

type ServiceRow = {
  id: string;
  title: string;
  details: string | null;
  price: number;
  images: ExistingImage[];
};

type ReservationRow = {
  id: string;
  fullName: string;
  phone: string;
  validated: boolean;
  service: { title: string };
};

export function ServicesTable({
  services,
  reservations,
}: {
  services: ServiceRow[];
  reservations: ReservationRow[];
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRow | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const serviceSearch = useCallback(
    (row: ServiceRow, q: string) =>
      [row.title, row.details].some((v) => normalizeSearch(v).includes(q)),
    []
  );
  const servicesTable = useTableQuery({
    data: services,
    searchFn: serviceSearch,
    pageSize: 10,
  });
  const servicePageIds = useMemo(
    () => servicesTable.rows.map((r) => r.id),
    [servicesTable.rows]
  );
  const serviceSelection = useRowSelection(servicePageIds);

  const reservationSearch = useCallback(
    (row: ReservationRow, q: string) =>
      [row.fullName, row.phone, row.service.title].some((v) => normalizeSearch(v).includes(q)),
    []
  );
  const reservationFilter = useCallback((row: ReservationRow, filters: Record<string, string>) => {
    if (filters.status === "validated" && !row.validated) return false;
    if (filters.status === "pending" && row.validated) return false;
    return true;
  }, []);
  const reservationsTable = useTableQuery({
    data: reservations,
    searchFn: reservationSearch,
    filterFn: reservationFilter,
    pageSize: 10,
  });
  const reservationPageIds = useMemo(
    () => reservationsTable.rows.map((r) => r.id),
    [reservationsTable.rows]
  );
  const reservationSelection = useRowSelection(reservationPageIds);

  return (
    <div className="space-y-10">
      <div>
        <TableToolbar
          title="Services"
          count={servicesTable.allTotal}
          onAdd={() => {
            setEditing(null);
            setOpen(true);
          }}
        />
        <TableControls
          search={servicesTable.search}
          onSearch={servicesTable.setSearch}
          searchPlaceholder="Titre, détails…"
          total={servicesTable.total}
          allTotal={servicesTable.allTotal}
        />
        <BulkDeleteBar
          selectedIds={serviceSelection.selectedIds}
          onClear={serviceSelection.clear}
          noun="service"
          title="Supprimer les services ?"
          onDelete={async (ids) => {
            for (const id of ids) await deleteService(id);
          }}
        />
        <DataTable
          columns={["Service", "Prix", "Images", ""]}
          empty="Aucun service."
          selection={{
            state: serviceSelection.pageState,
            onTogglePage: serviceSelection.togglePage,
          }}
        >
          {servicesTable.rows.map((s) => {
            const selected = serviceSelection.isSelected(s.id);
            return (
              <tr key={s.id} className={selectableRowClass(selected)}>
                <Td className="w-12 px-3">
                  <TableRowCheckbox
                    checked={selected}
                    onChange={() => serviceSelection.toggle(s.id)}
                    label={`Sélectionner ${s.title}`}
                  />
                </Td>
                <Td>
                  <div className="flex items-center gap-3">
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-secondary">
                      {s.images[0] && (
                        <Image src={s.images[0].url} alt="" fill className="object-cover" sizes="40px" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium">{s.title}</p>
                      {s.details && (
                        <p className="truncate text-[11px] text-muted-foreground">{s.details}</p>
                      )}
                    </div>
                  </div>
                </Td>
                <Td>{formatDh(s.price)}</Td>
                <Td>{s.images.length}</Td>
                <Td>
                  <RowActionsMenu
                    items={[
                      {
                        type: "button",
                        label: "Éditer",
                        icon: Pencil,
                        onSelect: () => {
                          setEditing(s);
                          setOpen(true);
                        },
                      },
                      { type: "separator" },
                      {
                        type: "delete",
                        title: "Supprimer le service ?",
                        description: `${s.title} sera retiré.`,
                        onDelete: () => deleteService(s.id),
                      },
                    ]}
                  />
                </Td>
              </tr>
            );
          })}
        </DataTable>
        <TablePagination
          page={servicesTable.page}
          pageCount={servicesTable.pageCount}
          pageSize={servicesTable.pageSize}
          total={servicesTable.total}
          onPageChange={servicesTable.setPage}
          onPageSizeChange={servicesTable.setPageSize}
        />
      </div>

      <section>
        <h2 className="mb-3 font-medium">Réservations</h2>
        <TableControls
          search={reservationsTable.search}
          onSearch={reservationsTable.setSearch}
          searchPlaceholder="Client, téléphone, service…"
          total={reservationsTable.total}
          allTotal={reservationsTable.allTotal}
          filters={[
            {
              key: "status",
              label: "Statut",
              value: reservationsTable.filters.status || "",
              onChange: (v) => reservationsTable.setFilter("status", v),
              options: [
                { value: "pending", label: "En attente" },
                { value: "validated", label: "Validée" },
              ],
            },
          ]}
        />
        {reservationSelection.count > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-secondary/50 px-3 py-2">
            <p className="text-sm">
              <span className="font-medium">{reservationSelection.count}</span> réservation
              {reservationSelection.count > 1 ? "s" : ""} sélectionnée
              {reservationSelection.count > 1 ? "s" : ""}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full"
                onClick={reservationSelection.clear}
              >
                Tout désélectionner
              </Button>
              <Button
                type="button"
                size="sm"
                className="rounded-full"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    try {
                      for (const id of reservationSelection.selectedIds) {
                        await validateReservation(id, true);
                      }
                      toast.success("Réservations validées");
                      reservationSelection.clear();
                      router.refresh();
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Erreur");
                    }
                  })
                }
              >
                Valider la sélection
              </Button>
            </div>
          </div>
        )}
        <DataTable
          columns={["Client", "Service", "Téléphone", "Statut", ""]}
          empty="Aucune réservation."
          selection={{
            state: reservationSelection.pageState,
            onTogglePage: reservationSelection.togglePage,
          }}
        >
          {reservationsTable.rows.map((r) => {
            const selected = reservationSelection.isSelected(r.id);
            return (
              <tr key={r.id} className={selectableRowClass(selected)}>
                <Td className="w-12 px-3">
                  <TableRowCheckbox
                    checked={selected}
                    onChange={() => reservationSelection.toggle(r.id)}
                    label={`Sélectionner ${r.fullName}`}
                  />
                </Td>
                <Td className="font-medium">{r.fullName}</Td>
                <Td>{r.service.title}</Td>
                <Td mono>{r.phone}</Td>
                <Td>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                    {r.validated ? "Validée" : "En attente"}
                  </span>
                </Td>
                <Td>
                  <RowActionsMenu
                    items={[
                      {
                        type: "button",
                        label: r.validated ? "Annuler validation" : "Valider",
                        onSelect: () =>
                          start(async () => {
                            try {
                              await validateReservation(r.id, !r.validated);
                              toast.success(
                                r.validated ? "Réservation annulée" : "Réservation validée"
                              );
                              router.refresh();
                            } catch (e) {
                              toast.error(e instanceof Error ? e.message : "Erreur");
                            }
                          }),
                      },
                    ]}
                  />
                </Td>
              </tr>
            );
          })}
        </DataTable>
        <TablePagination
          page={reservationsTable.page}
          pageCount={reservationsTable.pageCount}
          pageSize={reservationsTable.pageSize}
          total={reservationsTable.total}
          onPageChange={reservationsTable.setPage}
          onPageSizeChange={reservationsTable.setPageSize}
        />
      </section>

      <StudioModal
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Éditer le service" : "Nouveau service"}
        wide
      >
        <form
          key={editing?.id || "new"}
          className="grid gap-3"
          action={(fd) =>
            start(async () => {
              try {
                if (editing) fd.set("id", editing.id);
                await saveService(fd);
                toast.success(editing ? "Service mis à jour" : "Service créé");
                router.refresh();
                setOpen(false);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Erreur");
              }
            })
          }
        >
          <input
            name="title"
            required
            defaultValue={editing?.title}
            placeholder="Titre"
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
          <textarea
            name="details"
            defaultValue={editing?.details ?? ""}
            placeholder="Détails"
            className="rounded-xl border border-border bg-card px-3 py-2"
          />
          <input
            name="price"
            type="number"
            step="0.01"
            required
            defaultValue={editing?.price}
            placeholder="Prix"
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
          <ImageInput
            name="images"
            keepName="keepImageIds"
            label="Images"
            multiple
            maxFiles={6}
            existing={editing?.images ?? []}
          />
          <Button disabled={pending} className="w-full rounded-full">
            {pending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </form>
      </StudioModal>
    </div>
  );
}
