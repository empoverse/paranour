"use client";

import Link from "next/link";
import { Bell, BellRing } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminNotifications } from "@/hooks/use-admin-notifications";

/** Opens the full-page notifications inbox (no overlay). */
export function NotificationBell() {
  const { unread, live } = useAdminNotifications();

  return (
    <Link
      href="/admin/notifications"
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border hover:bg-secondary"
      aria-label={unread > 0 ? `${unread} notification(s) non lue(s)` : "Notifications"}
    >
      {unread > 0 ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-medium text-accent-foreground">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
      <span
        className={cn(
          "absolute bottom-0.5 right-0.5 size-1.5 rounded-full",
          live ? "bg-emerald-500" : "bg-amber-400"
        )}
        title={live ? "Temps réel connecté" : "Reconnexion…"}
      />
    </Link>
  );
}
