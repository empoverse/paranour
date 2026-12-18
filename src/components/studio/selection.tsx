"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/studio/confirm-dialog";
import { cn } from "@/lib/utils";

const checkboxClass =
  "h-4 w-4 cursor-pointer rounded border border-muted-foreground/50 bg-background accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function SelectAllCheckbox({
  state,
  onToggle,
  label = "Tout sélectionner sur cette page",
}: {
  state: "all" | "some" | "none";
  onToggle: () => void;
  label?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = state === "some";
  }, [state]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={state === "all"}
      onChange={onToggle}
      aria-label={label}
      className={checkboxClass}
    />
  );
}

export function RowCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label?: string;
}) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={label || "Sélectionner la ligne"}
      className={checkboxClass}
      onClick={(e) => e.stopPropagation()}
    />
  );
}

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
  onDelete: (ids: string[]) => Promise<void>;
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
          `${count} ${noun}${count > 1 ? "s" : ""} seront définitivement supprimé${count > 1 ? "s" : ""}.`
        }
        confirmLabel="Supprimer"
        destructive
        loading={pending}
        onConfirm={() =>
          start(async () => {
            try {
              await onDelete(selectedIds);
              toast.success(
                `${count} ${noun}${count > 1 ? "s" : ""} supprimé${count > 1 ? "s" : ""}`
              );
              onClear();
              setOpen(false);
              router.refresh();
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Suppression impossible");
            }
          })
        }
      />
    </>
  );
}

export async function runBulkDelete(
  ids: string[],
  deleteOne: (id: string) => Promise<void>
) {
  const errors: string[] = [];
  for (const id of ids) {
    try {
      await deleteOne(id);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "Erreur");
    }
  }
  if (errors.length) {
    if (errors.length === ids.length) {
      throw new Error(errors[0] || "Suppression impossible");
    }
    throw new Error(
      `${ids.length - errors.length} OK, ${errors.length} échec${errors.length > 1 ? "s" : ""}: ${errors[0]}`
    );
  }
}

export function selectableRowClass(selected: boolean) {
  return cn("hover:bg-secondary/30", selected && "bg-primary/5");
}
