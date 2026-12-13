"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ensureServiceWorker, subscribeDevicePush } from "@/lib/push/register-client";

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && Boolean((navigator as { standalone?: boolean }).standalone))
  );
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function EnablePush({
  audience = "admin",
  className,
  compact,
}: {
  audience?: "admin" | "customer";
  className?: string;
  compact?: boolean;
}) {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [needsInstall, setNeedsInstall] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ok = "Notification" in window && "serviceWorker" in navigator;
    setSupported(ok);
    setPermission(typeof Notification !== "undefined" ? Notification.permission : "default");
    if (isIos() && !isStandalone()) {
      setNeedsInstall(true);
    }
    if (!ok) return;

    void ensureServiceWorker()
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setSubscribed(Boolean(sub)))
      .catch(() => undefined);
  }, []);

  async function enable() {
    if (needsInstall) {
      toast.message("Sur iPhone : Partager → Sur l’écran d’accueil, puis rouvrez l’app et activez.");
      return;
    }

    setBusy(true);
    try {
      const result = await subscribeDevicePush(audience);
      if (!result.ok) {
        toast.error(result.error || "Impossible d’activer les notifications");
        return;
      }
      setPermission(Notification.permission);
      setSubscribed(true);
      if (result.error) {
        toast.message(result.error);
      } else {
        toast.success("Notifications activées — un test a été envoyé");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Impossible d’activer les notifications");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await ensureServiceWorker();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      toast.message("Notifications désactivées");
    } catch {
      toast.error("Impossible de désactiver");
    } finally {
      setBusy(false);
    }
  }

  if (compact) {
    if (!supported && !needsInstall) return null;
    return (
      <button
        type="button"
        onClick={() => void (subscribed ? disable() : enable())}
        disabled={busy}
        className={cn(
          "inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-secondary hover:text-foreground",
          subscribed && "text-primary",
          className
        )}
        title={subscribed ? "Désactiver les notifications" : "Activer les notifications push"}
        aria-label={subscribed ? "Désactiver les notifications" : "Activer les notifications push"}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : subscribed ? (
          <Bell className="h-4 w-4" />
        ) : (
          <BellOff className="h-4 w-4" />
        )}
      </button>
    );
  }

  return (
    <div className={cn("rounded-2xl border border-border bg-card p-4", className)}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-full border border-border p-2 text-muted-foreground">
          {subscribed ? <Bell className="h-4 w-4 text-primary" /> : <BellOff className="h-4 w-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Notifications push</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {needsInstall
              ? "Sur iPhone : Partager → Sur l’écran d’accueil, puis ouvrez l’icône et activez ici."
              : !supported
                ? "Ce navigateur ne gère pas les notifications push."
                : subscribed
                  ? "Vous recevrez les nouvelles commandes sur cet appareil (même écran verrouillé)."
                  : "Activez pour être alerté à chaque nouvelle commande."}
          </p>
          {permission === "denied" && (
            <p className="mt-1 text-xs text-destructive">
              Permission bloquée — réactivez-la dans les réglages du site / de l’app.
            </p>
          )}
        </div>
      </div>
      <div className="mt-3">
        <Button
          type="button"
          size="sm"
          variant={subscribed ? "outline" : "default"}
          disabled={busy || permission === "denied" || (!supported && !needsInstall)}
          onClick={() => void (subscribed ? disable() : enable())}
          className="w-full gap-2 sm:w-auto"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {subscribed ? "Désactiver" : needsInstall ? "Voir comment installer" : "Activer sur cet appareil"}
        </Button>
      </div>
    </div>
  );
}
