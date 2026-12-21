"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

const INTERVAL_MS = 5000;

export function AnnouncementBar({ messages }: { messages: string[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (paused || hovered || messages.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % messages.length), INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused, hovered, messages.length]);

  if (messages.length === 0) return null;

  return (
    <div
      className="relative bg-berry text-white"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <div className="container-pw flex min-h-10 items-center justify-center gap-3 px-12">
        <p className="overflow-hidden text-center text-[0.72rem] font-semibold uppercase tracking-[0.18em]" aria-live={paused ? "polite" : "off"}>
          <span key={index} className="enter-up inline-block">
            {messages[index]}
          </span>
        </p>
        {messages.length > 1 && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume announcements" : "Pause announcements"}
            className="absolute right-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:text-white focus-visible:outline-white"
          >
            {paused ? <Play aria-hidden className="h-3.5 w-3.5" /> : <Pause aria-hidden className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}
