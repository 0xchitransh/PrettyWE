"use client";

import clsx from "clsx";
import { useEffect, useRef, type CSSProperties } from "react";

export interface ButterflyPlacement {
  top: string;
  left: string;
  size: number;
  rotate: number;
  duration: number;
  delay: number;
  drift: [number, number, number, number, number, number];
  tone: "blush" | "berry" | "gold";
  /** Hidden below the md breakpoint, so phones show at most two. */
  desktopOnly?: boolean;
}

export interface SparklePlacement {
  top: string;
  left: string;
  size: number;
  duration: number;
  delay: number;
  desktopOnly?: boolean;
}

const TONES = {
  blush: { upper: "#E8BFC8", lower: "#F4DFE3", vein: "#B9707F" },
  berry: { upper: "#9A4560", lower: "#C98A9C", vein: "#5C2034" },
  gold: { upper: "#E3CE9F", lower: "#F3E7CB", vein: "#A8844A" },
};

export function ButterflyGlyph({ tone, className }: { tone: ButterflyPlacement["tone"]; className?: string }) {
  const c = TONES[tone];
  return (
    <svg viewBox="0 0 64 52" className={className} aria-hidden focusable="false">
      <g className="wing-l">
        <path d="M31 24 C22 4 6 0 3 9 C0 18 12 26 31 26 Z" fill={c.upper} stroke="#C8A66A" strokeWidth="0.9" />
        <path d="M31 27 C18 28 8 36 12 44 C16 51 27 42 31 29 Z" fill={c.lower} stroke="#C8A66A" strokeWidth="0.9" />
        <path d="M30 24 C20 16 12 12 8 11" fill="none" stroke={c.vein} strokeWidth="0.6" opacity="0.6" />
      </g>
      <g className="wing-r">
        <path d="M33 24 C42 4 58 0 61 9 C64 18 52 26 33 26 Z" fill={c.upper} stroke="#C8A66A" strokeWidth="0.9" />
        <path d="M33 27 C46 28 56 36 52 44 C48 51 37 42 33 29 Z" fill={c.lower} stroke="#C8A66A" strokeWidth="0.9" />
        <path d="M34 24 C44 16 52 12 56 11" fill="none" stroke={c.vein} strokeWidth="0.6" opacity="0.6" />
      </g>
      <ellipse cx="32" cy="27" rx="1.6" ry="9" fill="#5C2034" />
      <path d="M31.5 18 C30 13 28 11 26 10 M32.5 18 C34 13 36 11 38 10" fill="none" stroke="#5C2034" strokeWidth="0.7" strokeLinecap="round" />
    </svg>
  );
}

function Sparkle({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden focusable="false">
      <path d="M6 0l1.2 4.8L12 6l-4.8 1.2L6 12l-1.2-4.8L0 6l4.8-1.2z" fill="#C8A66A" />
    </svg>
  );
}

/**
 * Decorative butterflies and sparkles. Pure CSS animation (transform/opacity),
 * paused when off screen or when the tab is hidden, and never interactive.
 */
export function Butterflies({
  butterflies,
  sparkles = [],
  className,
}: {
  butterflies: ButterflyPlacement[];
  sparkles?: SparklePlacement[];
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let onScreen = true;
    const update = () => {
      el.dataset.paused = String(!onScreen || document.visibilityState === "hidden");
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
      el.dataset.paused = "true";
    };
  }, []);

  return (
    <div ref={ref} aria-hidden className={clsx("pointer-events-none absolute overflow-hidden", className ?? "inset-0")}>
      {butterflies.map((b, i) => (
        <div
          key={i}
          className={clsx("butterfly", b.desktopOnly && "hidden md:block")}
          style={
            {
              top: b.top,
              left: b.left,
              width: b.size,
              "--r0": `${b.rotate}deg`,
              "--r1": `${b.rotate + 8}deg`,
              "--r2": `${b.rotate - 4}deg`,
              "--r3": `${b.rotate + 5}deg`,
              "--dx1": `${b.drift[0]}px`,
              "--dy1": `${b.drift[1]}px`,
              "--dx2": `${b.drift[2]}px`,
              "--dy2": `${b.drift[3]}px`,
              "--dx3": `${b.drift[4]}px`,
              "--dy3": `${b.drift[5]}px`,
              "--dur": `${b.duration}s`,
              "--delay": `${b.delay}s`,
              "--flap": `${1.2 + (i % 3) * 0.35}s`,
              transform: `rotate(${b.rotate}deg)`,
            } as CSSProperties
          }
        >
          <ButterflyGlyph tone={b.tone} className="h-auto w-full drop-shadow-[0_6px_10px_rgba(118,45,67,0.18)]" />
        </div>
      ))}
      {sparkles.map((s, i) => (
        <div
          key={`s${i}`}
          className={clsx("sparkle", s.desktopOnly && "hidden md:block")}
          style={{ top: s.top, left: s.left, "--dur": `${s.duration}s`, "--delay": `${s.delay}s` } as CSSProperties}
        >
          <Sparkle size={s.size} />
        </div>
      ))}
    </div>
  );
}
