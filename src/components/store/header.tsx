import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { HeaderActions } from "./header-actions";

const links = [
  { href: "/shop", label: "Boutique" },
  { href: "/services", label: "Services" },
  { href: "/contact", label: "Contact" },
];

export function StoreHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <BrandLogo priority />
        <nav className="hidden items-center gap-8 text-sm md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
        <HeaderActions />
      </div>
    </header>
  );
}
