"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Clear leftover body lock if a dialog unmounted mid-close. */
function clearBodyLock() {
  if (typeof document === "undefined") return;
  document.body.style.pointerEvents = "";
  document.body.style.overflow = "";
  document.body.removeAttribute("data-scroll-locked");
  document.querySelectorAll("[data-radix-dialog-overlay]").forEach((el) => {
    if (el.getAttribute("data-state") === "closed") el.remove();
  });
}

export function StudioModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  // Client-only mount avoids SSR/hydration mismatch for the portal.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  // Never unmount DialogContent while open→closed — that leaves a sticky
  // overlay / body pointer-events:none and the page becomes unclickable.
  useEffect(() => {
    if (open) return;
    const id = window.setTimeout(clearBodyLock, 320);
    return () => window.clearTimeout(id);
  }, [open]);

  if (!ready) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) window.setTimeout(clearBodyLock, 320);
      }}
    >
      <DialogContent
        fullScreenMobile
        className={cn("dark flex flex-col overflow-hidden", wide && "md:max-w-2xl")}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          clearBodyLock();
        }}
      >
        <DialogHeader className="shrink-0 border-b border-border px-5 py-4 pr-14 text-left">
          <DialogTitle className="display text-2xl font-normal">{title}</DialogTitle>
          {description ? (
            <DialogDescription asChild>
              <p>{description}</p>
            </DialogDescription>
          ) : null}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:max-h-[calc(90dvh-5.5rem)]">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
