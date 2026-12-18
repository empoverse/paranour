"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Eye, Trash2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/studio/confirm-dialog";

export type RowActionItem =
  | {
      type: "link";
      label: string;
      href: string;
      icon?: LucideIcon;
    }
  | {
      type: "button";
      label: string;
      onSelect: () => void;
      icon?: LucideIcon;
      destructive?: boolean;
    }
  | {
      type: "delete";
      label?: string;
      title?: string;
      description?: string;
      onDelete: () => Promise<void>;
    }
  | { type: "separator" };

const triggerClass =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-input bg-background px-2.5 text-xs shadow-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60";

export function RowActionsMenu({
  items,
  label = "Actions",
  align = "end",
}: {
  items: RowActionItem[];
  label?: string;
  align?: "start" | "center" | "end";
}) {
  const [mounted, setMounted] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const deleteItem = items.find((i) => i.type === "delete") as
    | Extract<RowActionItem, { type: "delete" }>
    | undefined;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Same button markup on server + first client paint (orders-table pattern)
  if (!mounted) {
    return (
      <button type="button" className={triggerClass} aria-label={label} disabled>
        <MoreHorizontal className="h-4 w-4" />
        <span className="hidden sm:inline">{label}</span>
      </button>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className={triggerClass} aria-label={label}>
            <MoreHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className="w-44">
          {items.map((item, index) => {
            if (item.type === "separator") {
              return <DropdownMenuSeparator key={`sep-${index}`} />;
            }
            if (item.type === "link") {
              const Icon = item.icon || Eye;
              return (
                <DropdownMenuItem key={`${item.label}-${index}`} asChild>
                  <Link href={item.href} className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                </DropdownMenuItem>
              );
            }
            if (item.type === "button") {
              const Icon = item.icon || Pencil;
              return (
                <DropdownMenuItem
                  key={`${item.label}-${index}`}
                  destructive={item.destructive}
                  onSelect={() => item.onSelect()}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </DropdownMenuItem>
              );
            }
            if (item.type === "delete") {
              return (
                <DropdownMenuItem
                  key={`delete-${index}`}
                  destructive
                  onSelect={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {item.label || "Supprimer"}
                </DropdownMenuItem>
              );
            }
            return null;
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      {deleteItem && deleteOpen ? (
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title={deleteItem.title || "Supprimer ?"}
          description={deleteItem.description || "Cette action est définitive."}
          confirmLabel="Supprimer"
          destructive
          loading={pending}
          onConfirm={() =>
            start(async () => {
              try {
                await deleteItem.onDelete();
                toast.success("Supprimé");
                setDeleteOpen(false);
                router.refresh();
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Suppression impossible");
              }
            })
          }
        />
      ) : null}
    </>
  );
}
