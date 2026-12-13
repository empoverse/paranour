"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Package, ShoppingBag, ShieldAlert, X, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { EnablePush } from "@/components/pwa/enable-push";
import { useAdminNotifications } from "@/hooks/use-admin-notifications";

function iconFor(type: "order" | "stock" | "sensitive") {
  if (type === "order") return ShoppingBag;
  if (type === "stock") return Package;
  return ShieldAlert;
}

function timeLabel(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "à l’instant";
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.floor(hours / 24)} j`;
}

export function NotificationBell() {
  const { items, unread, live, markAllRead, markRead } = useAdminNotifications();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border hover:bg-secondary"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-medium text-accent-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-background md:inset-auto md:right-4 md:top-16 md:h-[min(36rem,calc(100dvh-5rem))] md:w-[24rem] md:overflow-hidden md:rounded-2xl md:border md:border-border md:shadow-xl">
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div>
              <p className="text-base font-medium md:text-sm">Notifications</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Radio className={cn("h-3 w-3", live ? "text-primary" : "text-muted-foreground")} />
                {live ? "Temps réel connecté" : "Reconnexion…"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button
                  type="button"
                  className="text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => void markAllRead()}
                >
                  Tout lu
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border hover:bg-secondary"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div className="border-b border-border px-4 py-3">
            <EnablePush audience="admin" />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
            {items.length === 0 ? (
              <p className="px-4 py-16 text-center text-sm text-muted-foreground">Aucune alerte.</p>
            ) : (
              items.map((item) => {
                const Icon = iconFor(item.type);
                return (
                  <Link
                    key={item.id}
                    href={item.href || "/admin"}
                    onClick={() => {
                      void markRead(item.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex gap-3 border-b border-border px-4 py-4 active:bg-secondary/60",
                      !item.readAt && "bg-secondary/25"
                    )}
                  >
                    <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-[15px] font-medium leading-snug md:text-sm">{item.title}</span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {timeLabel(item.createdAt)}
                        </span>
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground md:text-xs">{item.body}</span>
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
