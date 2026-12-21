"use client";

import { Pause, Play } from "lucide-react";
import { useState } from "react";

function Star() {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="mx-6 h-2.5 w-2.5 shrink-0 text-gold" fill="currentColor">
      <path d="M6 0l1.2 4.8L12 6l-4.8 1.2L6 12l-1.2-4.8L0 6l4.8-1.2z" />
    </svg>
  );
}

/** Soft scrolling strip. Pauses on hover, focus or with its button. */
export function Marquee({ items }: { items: string[] }) {
  const [paused, setPaused] = useState(false);
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((t, i) => (
        <li key={i} className="flex items-center whitespace-nowrap font-serif text-xl italic text-berry sm:text-2xl">
          {t}
          <Star />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="marquee relative overflow-hidden border-y border-line bg-pearl py-4" data-paused={paused}>
      <div className="marquee-track">
        {row(false)}
        {row(true)}
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Play scrolling text" : "Pause scrolling text"}
        className="absolute right-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-pearl text-muted shadow-soft hover:text-berry"
      >
        {paused ? <Play aria-hidden className="h-4 w-4" /> : <Pause aria-hidden className="h-4 w-4" />}
      </button>
    </div>
  );
}
