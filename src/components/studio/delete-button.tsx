"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "./confirm-dialog";

export function DeleteButton({
  label = "Suppr.",
  title = "Supprimer ?",
  description = "Cette action est définitive.",
  confirmLabel = "Supprimer",
  className = "text-sm text-destructive",
  onDelete,
}: {
  label?: string;
  title?: string;
  description?: string;
  confirmLabel?: string;
  className?: string;
  onDelete: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        destructive
        loading={pending}
        onConfirm={() =>
          start(async () => {
            try {
              await onDelete();
              toast.success("Supprimé");
              setOpen(false);
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Suppression impossible");
            }
          })
        }
      />
    </>
  );
}
