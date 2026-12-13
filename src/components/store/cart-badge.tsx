"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { CART_COOKIE } from "@/lib/constants";
import { parseCart } from "@/lib/cart-client";

function readCount() {
  if (typeof document === "undefined") return 0;
  const raw = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${CART_COOKIE}=`))
    ?.slice(CART_COOKIE.length + 1);
  if (!raw) return 0;
  try {
    return parseCart(decodeURIComponent(raw)).reduce((n, i) => n + i.qty, 0);
  } catch {
    return 0;
  }
}

export function CartBadge() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(readCount());
    sync();
    window.addEventListener("zn:cart", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("zn:cart", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  return (
    <Link href="/cart" className="relative rounded-full p-2 hover:bg-secondary" aria-label="Panier">
      <ShoppingBag className="h-5 w-5" />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground">
          {count}
        </span>
      )}
    </Link>
  );
}

export function notifyCartChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("zn:cart"));
  }
}
