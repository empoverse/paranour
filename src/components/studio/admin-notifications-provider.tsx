"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  ensureServiceWorker,
  showNotificationViaSW,
  subscribeDevicePush,
} from "@/lib/push/register-client";

export type AdminNotice = {
  id: string;
  type: "order" | "stock" | "sensitive";
  title: string;
  body: string;
  href: string | null;
  createdAt: string;
  readAt?: string | null;
};

type AdminNotificationsContextValue = {
  items: AdminNotice[];
  unread: number;
  live: boolean;
  pushEnabled: boolean;
  load: () => Promise<void>;
  markAllRead: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  enablePush: () => Promise<void>;
};

const AdminNotificationsContext = createContext<AdminNotificationsContextValue | null>(null);

export function useAdminNotifications() {
  const ctx = useContext(AdminNotificationsContext);
  if (!ctx) {
    throw new Error("useAdminNotifications must be used within AdminNotificationsProvider");
  }
  return ctx;
}

async function showDeviceNotification(notice: AdminNotice) {
  const link = notice.href || "/admin/notifications";
  await showNotificationViaSW(notice.title, {
    body: notice.body,
    tag: notice.id,
    data: { link, href: link },
  });
}

export function AdminNotificationsProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<AdminNotice[]>([]);
  const [unread, setUnread] = useState(0);
  const [live, setLive] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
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

  const enablePush = useCallback(async () => {
    const result = await subscribeDevicePush("admin");
    const granted =
      typeof Notification !== "undefined" && Notification.permission === "granted";
    setPushEnabled(result.ok || granted);
    if (!result.ok) {
      toast.error(result.error || "Impossible d’activer les notifications");
      return;
    }
    if (result.error) {
      toast.message(result.error);
      return;
    }
    toast.success("Notifications activées — un test a été envoyé");
  }, []);

  const ingest = useCallback((notice: AdminNotice, { alert }: { alert: boolean }) => {
    if (!notice?.id) return;
    const isNew = !seenRef.current.has(notice.id);
    seenRef.current.add(notice.id);
    setItems((prev) => [notice, ...prev.filter((n) => n.id !== notice.id)].slice(0, 50));
    if (isNew) {
      setUnread((n) => n + 1);
      if (alert) {
        void showDeviceNotification(notice);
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
    let cancelled = false;
    let startId: number | null = null;
    let idleId: number | null = null;

    // Defer push/fetch/SSE until after RSC Lazy hydration. Hitting
    // /api/admin/notifications* during first paint compiles those routes in
    // `next dev`, HMR-invalidates the page chunk, and webpack loops on
    // options.factory undefined → NotFoundErrorBoundary recreate forever.
    const boot = () => {
      if (cancelled) return;
      const host = window.location.hostname;
      const localDev =
        process.env.NODE_ENV === "development" ||
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "[::1]";

      if (!localDev) {
        void ensureServiceWorker();
        if ("Notification" in window) {
          const granted = Notification.permission === "granted";
          setPushEnabled(granted);
          if (granted) {
            void subscribeDevicePush("admin").then((r) => {
              if (!cancelled) setPushEnabled(r.ok || granted);
            });
          }
        }
      }
      void load();
    };

    const afterIdle = () => {
      const delay = process.env.NODE_ENV === "development" ? 900 : 0;
      startId = window.setTimeout(boot, delay);
    };

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(afterIdle, { timeout: 2500 });
    } else {
      startId = window.setTimeout(afterIdle, 300);
    }

    return () => {
      cancelled = true;
      if (idleId != null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (startId != null) window.clearTimeout(startId);
    };
  }, [load]);

  useEffect(() => {
    let es: EventSource | null = null;
    let pollId: number | null = null;
    let retryId: number | null = null;
    let startId: number | null = null;
    let idleId: number | null = null;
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

    const afterIdle = () => {
      const delay = process.env.NODE_ENV === "development" ? 900 : 0;
      startId = window.setTimeout(connect, delay);
    };

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(afterIdle, { timeout: 2500 });
    } else {
      startId = window.setTimeout(afterIdle, 300);
    }

    return () => {
      stopped = true;
      es?.close();
      stopPoll();
      if (retryId != null) window.clearTimeout(retryId);
      if (idleId != null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (startId != null) window.clearTimeout(startId);
    };
  }, [ingest, load]);

  const markAllRead = useCallback(async () => {
    const res = await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { unread: number };
    setUnread(data.unread);
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
  }, []);

  const markRead = useCallback(async (id: string) => {
    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [id] }),
    });
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: n.readAt || new Date().toISOString() } : n))
    );
    setUnread((n) => Math.max(0, n - 1));
  }, []);

  const value = useMemo(
    () => ({
      items,
      unread,
      live,
      pushEnabled,
      load,
      markAllRead,
      markRead,
      enablePush,
    }),
    [items, unread, live, pushEnabled, load, markAllRead, markRead, enablePush]
  );

  return (
    <AdminNotificationsContext.Provider value={value}>{children}</AdminNotificationsContext.Provider>
  );
}
