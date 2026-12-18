"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminNotifications } from "@/hooks/use-admin-notifications";

/** Persistent prompt until this device has system notification permission. */
export function PushEnableBanner() {
  const pathname = usePathname();
  const { pushEnabled, enablePush, live } = useAdminNotifications();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  // Avoid SSR/client mismatch (Notification.permission is browser-only)
  if (!ready) return null;
  if (pushEnabled || pathname.startsWith("/admin/notifications")) return null;

  return (
    <div className="mb-4 flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-0.5">
        <p className="flex items-center gap-2 text-sm font-medium">
          <BellRing className="size-4 shrink-0" />
          Activer les popups mobile
        </p>
        <p className="text-xs text-muted-foreground">
          Sans cette étape, les alertes restent dans l’app (cloche) et ne sortent pas en
          notification système. Temps réel: {live ? "connecté" : "reconnexion…"}.
        </p>
      </div>
      <Button type="button" size="sm" className="shrink-0" onClick={() => void enablePush()}>
        Autoriser les notifications
      </Button>
    </div>
  );
}
