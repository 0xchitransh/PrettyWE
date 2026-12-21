"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { IconButton } from "@/components/ui/primitives";

/** Horizontally scrolling row with scroll-snap and optional arrow buttons. */
export function ProductRail({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const reduced = document.documentElement.dataset.motion !== "full";
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: reduced ? "auto" : "smooth" });
  };
  return (
    <div className="relative">
      <div className="mb-4 hidden justify-end gap-2 md:flex">
        <IconButton label={`Scroll ${label} left`} onClick={() => scroll(-1)} className="border border-line">
          <ChevronLeft aria-hidden className="h-5 w-5" />
        </IconButton>
        <IconButton label={`Scroll ${label} right`} onClick={() => scroll(1)} className="border border-line">
          <ChevronRight aria-hidden className="h-5 w-5" />
        </IconButton>
      </div>
      <ul
        ref={ref}
        aria-label={label}
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-4 [scrollbar-width:thin] md:-mx-0 md:gap-6 md:px-0"
      >
        {children}
      </ul>
    </div>
  );
}

export function RailItem({ children }: { children: ReactNode }) {
  return <li className="w-[68%] shrink-0 snap-start xs:w-[46%] md:w-[31%] lg:w-[23.5%]">{children}</li>;
}
