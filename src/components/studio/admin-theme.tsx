"use client";

import { useEffect } from "react";

/** Applies `.dark` on <html> so portaled toasts/dialogs match Studio. */
export function AdminTheme() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("dark");
    return () => root.classList.remove("dark");
  }, []);
  return null;
}
