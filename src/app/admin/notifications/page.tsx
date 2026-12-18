"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BellRing, Package, Radio, ShieldAlert, ShoppingBag, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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

export default function AdminNotificationsPage() {
  const { items, unread, live, load, markAllRead, markRead, pushEnabled, enablePush } =
    useAdminNotifications();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-2xl tracking-tight">Notifications</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            {live ? (
              <Radio className="h-3.5 w-3.5 text-primary" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-destructive" />
            )}
            {live ? "Temps réel connecté" : "Reconnexion…"}
            {unread > 0 ? ` · ${unread} non lue(s)` : " · À jour"}
          </p>
        </div>
        {unread > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => void markAllRead()}>
            Tout lu
          </Button>
        )}
      </div>

      {ready ? (
        !pushEnabled ? (
          <Button type="button" className="h-11 w-full gap-2" onClick={() => void enablePush()}>
            <BellRing className="h-4 w-4" />
            Activer les popups système
          </Button>
        ) : (
          <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            Push activé — les nouvelles commandes apparaissent aussi en notification mobile.
          </p>
        )
      ) : (
        <div className="h-11" aria-hidden />
      )}

      <div className="overflow-hidden rounded-2xl border border-border">
        {items.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-muted-foreground">
            Aucune alerte pour le moment.
          </p>
        ) : (
          items.map((item) => {
            const Icon = iconFor(item.type);
            return (
              <Link
                key={item.id}
                href={item.href || "/admin"}
                onClick={() => void markRead(item.id)}
                className={cn(
                  "flex gap-3 border-b border-border px-4 py-4 last:border-b-0 active:bg-secondary/60",
                  !item.readAt && "bg-secondary/25"
                )}
              >
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-[15px] font-medium leading-snug">{item.title}</span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {timeLabel(item.createdAt)}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">{item.body}</span>
                </span>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
