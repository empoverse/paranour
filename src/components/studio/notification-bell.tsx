"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Package, ShoppingBag, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Notice = {
  id: string;
  type: "order" | "stock" | "sensitive";
  title: string;
  body: string;
  href: string | null;
  createdAt: string;
  readAt?: string | null;
};

function iconFor(type: Notice["type"]) {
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
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: Notice[]; unread?: number };
      setItems(Array.isArray(data.items) ? data.items : []);
      setUnread(typeof data.unread === "number" ? data.unread : 0);
    } catch {
      /* keep last known state */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let es: EventSource | null = new EventSource("/api/admin/notifications/stream");
    let pollId: number | null = null;
    let stopped = false;

    const onNotification = (event: Event) => {
      try {
        const notice = JSON.parse((event as MessageEvent).data) as Notice;
        if (!notice?.id) return;
        setItems((prev) => [notice, ...prev.filter((n) => n.id !== notice.id)].slice(0, 30));
        setUnread((n) => n + 1);
        toast(notice.title, {
          description: notice.body,
          action: notice.href
            ? {
                label: "Voir",
                onClick: () => {
                  window.location.href = notice.href!;
                },
              }
            : undefined,
        });
      } catch {
        /* ignore malformed SSE payloads */
      }
    };

    const onHeartbeat = (event: Event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { unread?: number };
        if (typeof data.unread === "number") setUnread(data.unread);
      } catch {
        /* ignore */
      }
    };

    const startPoll = () => {
      if (pollId != null || stopped) return;
      pollId = window.setInterval(() => void load(), 12000);
    };

    es.addEventListener("notification", onNotification);
    es.addEventListener("heartbeat", onHeartbeat);
    es.onerror = () => {
      es?.close();
      es = null;
      startPoll();
    };

    return () => {
      stopped = true;
      es?.close();
      if (pollId != null) window.clearInterval(pollId);
    };
  }, [load]);

  async function markAllRead() {
    const res = await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { unread: number };
    setUnread(data.unread);
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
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
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Fermer"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-medium">Notifications</p>
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-foreground"
                onClick={() => void markAllRead()}
              >
                Tout lu
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">Aucune alerte.</p>
              ) : (
                items.map((item) => {
                  const Icon = iconFor(item.type);
                  return (
                    <Link
                      key={item.id}
                      href={item.href || "/admin"}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex gap-3 border-b border-border px-4 py-3 hover:bg-secondary/50",
                        !item.readAt && "bg-secondary/20"
                      )}
                    >
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium">{item.title}</span>
                          <span className="shrink-0 text-[10px] text-muted-foreground">
                            {timeLabel(item.createdAt)}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{item.body}</span>
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
