"use client";

import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        richColors
        closeButton
        position="top-center"
        toastOptions={{
          classNames: {
            toast: "border border-border bg-background text-foreground shadow-lg",
            description: "text-muted-foreground",
          },
        }}
      />
    </>
  );
}
