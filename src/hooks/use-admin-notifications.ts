"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export type AdminNotice = {
  id: string;
  type: "order" | "stock" | "sensitive";
  title: string;
  body: string;
  href: string | null;
  createdAt: string;
  readAt?: string | null;
};

function showDeviceNotification(notice: AdminNotice) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") {
    // Still show a system banner when possible (installed PWA / desktop)
  }
  try {
    const n = new Notification(notice.title, {
      body: notice.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: notice.id,
      data: { href: notice.href || "/admin" },
    });
    n.onclick = () => {
      window.focus();
      if (notice.href) window.location.href = notice.href;
      n.close();
    };
  } catch {
    /* Safari may require service-worker showNotification */
    void navigator.serviceWorker?.ready.then((reg) =>
      reg.showNotification(notice.title, {
        body: notice.body,
        icon: "/icons/icon-192.png",
        tag: notice.id,
        data: { href: notice.href || "/admin" },
      })
    );
  }
}

export function useAdminNotifications() {
  const [items, setItems] = useState<AdminNotice[]>([]);
  const [unread, setUnread] = useState(0);
  const [live, setLive] = useState(false);
  const seenRef = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: AdminNotice[]; unread?: number };
      const list = Array.isArray(data.items) ? data.items : [];
      setItems(list);
      setUnread(typeof data.unread === "number" ? data.unread : 0);
      list.forEach((n) => seenRef.current.add(n.id));
    } catch {
      /* keep last */
    }
  }, []);

  const ingest = useCallback((notice: AdminNotice, { alert }: { alert: boolean }) => {
    if (!notice?.id) return;
    const isNew = !seenRef.current.has(notice.id);
    seenRef.current.add(notice.id);
    setItems((prev) => [notice, ...prev.filter((n) => n.id !== notice.id)].slice(0, 50));
    if (isNew) {
      setUnread((n) => n + 1);
      if (alert) {
        showDeviceNotification(notice);
        toast(notice.title, {
          description: notice.body,
          duration: 8000,
          action: notice.href
            ? {
                label: "Voir",
                onClick: () => {
                  window.location.href = notice.href!;
                },
              }
            : undefined,
        });
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Realtime: SSE stream (works on Vercel; WS upgrade is not supported on serverless)
  useEffect(() => {
    let es: EventSource | null = null;
    let pollId: number | null = null;
    let retryId: number | null = null;
    let stopped = false;
    let attempt = 0;

    const startPoll = () => {
      if (pollId != null || stopped) return;
      setLive(false);
      pollId = window.setInterval(() => void load(), 4000);
    };

    const stopPoll = () => {
      if (pollId != null) {
        window.clearInterval(pollId);
        pollId = null;
      }
    };

    const connect = () => {
      if (stopped) return;
      es?.close();
      es = new EventSource("/api/admin/notifications/stream");

      es.addEventListener("notification", (event) => {
        try {
          const notice = JSON.parse((event as MessageEvent).data) as AdminNotice;
          ingest(notice, { alert: true });
        } catch {
          /* ignore */
        }
      });

      es.addEventListener("heartbeat", (event) => {
        setLive(true);
        stopPoll();
        attempt = 0;
        try {
          const data = JSON.parse((event as MessageEvent).data) as { unread?: number };
          if (typeof data.unread === "number") setUnread(data.unread);
        } catch {
          /* ignore */
        }
      });

      es.onerror = () => {
        es?.close();
        es = null;
        setLive(false);
        startPoll();
        const delay = Math.min(15000, 1000 * 2 ** attempt);
        attempt += 1;
        retryId = window.setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      stopped = true;
      es?.close();
      stopPoll();
      if (retryId != null) window.clearTimeout(retryId);
    };
  }, [ingest, load]);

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

  async function markRead(id: string) {
    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [id] }),
    });
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: n.readAt || new Date().toISOString() } : n))
    );
    setUnread((n) => Math.max(0, n - 1));
  }

  return { items, unread, live, load, markAllRead, markRead };
}
