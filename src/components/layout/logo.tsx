import Link from "next/link";
import clsx from "clsx";
import type { CSSProperties } from "react";

const LETTERS = "PRETTYWE".split("");

export function Logo({ className, animate = false }: { className?: string; animate?: boolean }) {
  return (
    <Link href="/" aria-label="PRETTYWE home" className={clsx("group inline-flex items-center gap-1.5", className)}>
      <span aria-hidden className="relative whitespace-nowrap font-serif text-[1.6rem] font-semibold leading-none tracking-[0.16em] text-berry md:text-[1.85rem]">
        {LETTERS.map((l, i) => (
          <span key={i} className={animate ? "logo-letter" : undefined} style={{ "--i": i } as CSSProperties}>
            {l}
          </span>
        ))}
        <svg
          viewBox="0 0 12 12"
          className={clsx(
            "absolute -right-3 -top-1.5 h-2.5 w-2.5 text-gold transition-transform duration-500 group-hover:rotate-90",
            animate && "logo-letter",
          )}
          style={{ "--i": LETTERS.length } as CSSProperties}
          fill="currentColor"
        >
          <path d="M6 0l1.2 4.8L12 6l-4.8 1.2L6 12l-1.2-4.8L0 6l4.8-1.2z" />
        </svg>
      </span>
    </Link>
  );
}
