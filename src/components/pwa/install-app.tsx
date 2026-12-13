"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download, Share, X } from "lucide-react";
import { STORE } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "paranour-pwa-dismissed";

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari
    ("standalone" in navigator && Boolean((navigator as { standalone?: boolean }).standalone))
  );
}

function isIosSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome/.test(ua);
  return ios && safari;
}

export function InstallApp() {
  const pathname = usePathname();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* ignore registration errors */
      });
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/admin")) return;
    if (isStandalone()) return;
    if (localStorage.getItem(DISMISS_KEY) === "1") return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setOpen(true);
      setIosHint(false);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);

    // iOS has no beforeinstallprompt — show Add to Home Screen tip after a short delay
    let iosTimer: number | undefined;
    if (isIosSafari()) {
      iosTimer = window.setTimeout(() => {
        setIosHint(true);
        setOpen(true);
      }, 2500);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (iosTimer) window.clearTimeout(iosTimer);
    };
  }, [pathname]);

  function dismiss() {
    setOpen(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  async function install() {
    if (!deferred) return;
    setBusy(true);
    try {
      await deferred.prompt();
      await deferred.userChoice;
      setDeferred(null);
      setOpen(false);
    } catch {
      /* user cancelled */
    } finally {
      setBusy(false);
    }
  }

  if (!open || isStandalone() || pathname?.startsWith("/admin")) return null;

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 p-4 sm:bottom-4 sm:left-auto sm:right-4 sm:max-w-sm sm:p-0",
        "pointer-events-none"
      )}
      role="dialog"
      aria-label="Installer l’application"
    >
      <div className="pointer-events-auto rounded-2xl border border-border bg-card p-4 shadow-lg">
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-xl border border-border"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-semibold tracking-tight text-foreground">
              Installer {STORE.name}
            </p>
            {iosHint ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Sur iPhone : touchez{" "}
                <Share className="inline h-3.5 w-3.5 align-text-bottom" aria-hidden /> Partager, puis{" "}
                <strong className="font-medium text-foreground">Sur l’écran d’accueil</strong>.
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                Accès rapide depuis l’écran d’accueil — comme une vraie app.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex gap-2">
          {!iosHint && deferred && (
            <Button type="button" className="flex-1 gap-2" onClick={() => void install()} disabled={busy}>
              <Download className="h-4 w-4" />
              {busy ? "Installation…" : "Installer"}
            </Button>
          )}
          <Button type="button" variant="outline" className={iosHint ? "flex-1" : undefined} onClick={dismiss}>
            Plus tard
          </Button>
        </div>
      </div>
    </div>
  );
}
