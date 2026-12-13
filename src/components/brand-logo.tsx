import Image from "next/image";
import Link from "next/link";
import { STORE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function BrandLogo({
  href = "/",
  className,
  markClassName,
  showWordmark = true,
  priority,
}: {
  href?: string;
  className?: string;
  markClassName?: string;
  showWordmark?: boolean;
  priority?: boolean;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative inline-flex h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-black",
          markClassName
        )}
      >
        <Image
          src={STORE.logo}
          alt={STORE.name}
          fill
          className="object-cover"
          sizes="40px"
          priority={priority}
        />
      </span>
      {showWordmark && (
        <span className="display text-xl leading-none tracking-tight md:text-2xl">
          {STORE.name}
        </span>
      )}
    </Link>
  );
}
