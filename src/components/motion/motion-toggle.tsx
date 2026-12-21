"use client";

import { Sparkles } from "lucide-react";
import clsx from "clsx";
import { setMotionMode, useMotionMode } from "./motion-preference";

export function MotionToggle({ className }: { className?: string }) {
  const mode = useMotionMode();
  const reduced = mode === "reduced";
  return (
    <button
      type="button"
      aria-pressed={reduced}
      onClick={() => setMotionMode(reduced ? "full" : "reduced")}
      className={clsx(
        "inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold text-espresso transition-colors hover:border-berry hover:text-berry",
        className,
      )}
    >
      <Sparkles aria-hidden className="h-4 w-4" />
      Reduce motion: {reduced ? "On" : "Off"}
    </button>
  );
}
