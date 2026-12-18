"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/studio/confirm-dialog";

export function BulkDeleteBar({
  selectedIds,
  onClear,
  onDelete,
  title = "Supprimer la sélection ?",
  description,
  noun = "élément",
}: {
  selectedIds: string[];
  onClear: () => void;
  onDelete: (ids: string[]) => Promise<unknown>;
  title?: string;
  description?: string;
  noun?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const count = selectedIds.length;
  if (count <= 0) return null;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-secondary/50 px-3 py-2">
        <p className="text-sm">
          <span className="font-medium">{count}</span> {noun}
          {count > 1 ? "s" : ""} sélectionné{count > 1 ? "s" : ""}
        </p>
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={onClear}>
            <X className="h-3.5 w-3.5" />
            Tout désélectionner
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="rounded-full"
            onClick={() => setOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Supprimer
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={
          description ||
          `${count} ${noun}${count > 1 ? "s" : ""} seront définitivement supprimé${
            count > 1 ? "s" : ""
          }.`
        }
        confirmLabel="Supprimer"
        destructive
        loading={pending}
        onConfirm={() =>
          start(async () => {
            try {
              await onDelete(selectedIds);
              toast.success(
                `${count} ${noun}${count > 1 ? "s" : ""} traité${count > 1 ? "s" : ""}`
              );
              onClear();
              setOpen(false);
              router.refresh();
            } catch (e) {
              const msg = e instanceof Error ? e.message : "Suppression impossible";
              toast.error(msg.length > 180 ? "Suppression partielle ou impossible" : msg);
              router.refresh();
            }
          })
        }
      />
    </>
  );
}

export type BulkDeleteOutcome = {
  ok: number;
  failed: number;
  archived?: number;
  errors: string[];
};

export async function runBulkDelete(
  ids: string[],
  deleteOne: (id: string) => Promise<unknown>
): Promise<BulkDeleteOutcome> {
  const errors: string[] = [];
  let ok = 0;
  let archived = 0;
  for (const id of ids) {
    try {
      const result = await deleteOne(id);
      ok += 1;
      if (
        result &&
        typeof result === "object" &&
        "mode" in result &&
        (result as { mode?: string }).mode === "archived"
      ) {
        archived += 1;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur";
      // Never surface raw Prisma / Turbopack dumps in the toast
      const clean =
        msg.includes("OrderProduct") || msg.includes("foreign key") || msg.includes("RESTRICT")
          ? "Produit lié à une commande — impossible de supprimer"
          : msg.length > 160
            ? "Suppression impossible"
            : msg;
      errors.push(clean);
    }
  }
  const failed = errors.length;
  if (failed && failed === ids.length) {
    throw new Error(errors[0] || "Suppression impossible");
  }
  if (failed) {
    throw new Error(
      `${ok} OK, ${failed} échec${failed > 1 ? "s" : ""}: ${errors[0]}`
    );
  }
  return { ok, failed: 0, archived, errors: [] };
}
