"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { SignOutButton } from "./sign-out-button";
import { StudioNav } from "./nav";
import { AdminTheme } from "./admin-theme";
import { STORE } from "@/lib/constants";
import { NotificationBell } from "./notification-bell";
import { PushEnableBanner } from "./push-enable-banner";
import { AdminNotificationsProvider } from "./admin-notifications-provider";
import { AiAssistant } from "./ai-assistant";
import { cn } from "@/lib/utils";

const SIDEBAR_KEY = "zn-studio-sidebar";

export function AdminShell({
  children,
  permissions = [],
}: {
  children: React.ReactNode;
  permissions?: string[];
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === "1");
    setReady(true);
  }, []);

  // SSR + first client paint always expanded — collapse only after mount.
  const slim = ready && collapsed;

  function toggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      return next;
    });
  }

  return (
    <AdminNotificationsProvider>
      <div className="admin-root dark fixed inset-0 flex bg-background text-foreground">
        <AdminTheme />

        <aside
          className={cn(
            "hidden shrink-0 flex-col border-r border-border transition-[width] duration-200 md:flex",
            slim ? "w-[72px]" : "w-64"
          )}
        >
          <div className={cn("pb-4 pt-5", slim ? "px-3" : "px-4")}>
            <Link
              href="/admin"
              className={cn("flex items-center gap-2.5", slim && "justify-center")}
            >
              <span className="relative inline-flex h-8 w-8 shrink-0 overflow-hidden rounded-md bg-black">
                <Image src={STORE.logo} alt={STORE.name} fill className="object-cover" sizes="32px" />
              </span>
              {!slim ? (
                <span className="display text-xl leading-none tracking-tight">{STORE.name}</span>
              ) : null}
            </Link>
            {!slim ? (
              <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Studio
              </p>
            ) : null}
          </div>

          <StudioNav variant="side" collapsed={slim} permissions={permissions} />

          <div className="border-t border-border p-2">
            {slim ? (
              <button
                type="button"
                onClick={toggleSidebar}
                className="flex w-full items-center justify-center rounded-xl py-2.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label="Ouvrir le menu"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            ) : (
              <SignOutButton />
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSidebar}
                className="hidden h-10 w-10 items-center justify-center rounded-full border border-border hover:bg-secondary md:inline-flex"
                aria-label={slim ? "Ouvrir le menu" : "Réduire le menu"}
              >
                {slim ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
              <div className="flex items-center gap-2 md:hidden">
                <span className="relative inline-flex h-7 w-7 overflow-hidden rounded-md bg-black">
                  <Image src={STORE.logo} alt="" fill className="object-cover" sizes="28px" />
                </span>
                <div>
                  <p className="display text-lg leading-none">{STORE.name}</p>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Studio
                  </p>
                </div>
              </div>
              <p className="hidden text-sm text-muted-foreground md:block">Tableau de bord</p>
            </div>
            <div className="flex items-center gap-2">
              <AiAssistant />
              <NotificationBell />
              <Link
                href="/"
                className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                Boutique
              </Link>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
            <div className="mx-auto w-full max-w-[1600px]">
              <PushEnableBanner />
              {children}
            </div>
          </main>

          <StudioNav variant="bar" permissions={permissions} />
        </div>
      </div>
    </AdminNotificationsProvider>
  );
}
