"use client";

import clsx from "clsx";
import { Minus, Plus } from "lucide-react";

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  label,
  size = "md",
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max: number;
  label: string;
  size?: "sm" | "md";
}) {
  const btn = clsx(
    "inline-flex items-center justify-center rounded-full text-berry transition-colors hover:bg-blush-soft disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:bg-transparent",
    "h-11 w-11", // 44px touch target at every size
  );
  return (
    <div
      role="group"
      aria-label={label}
      className={clsx("inline-flex items-center rounded-full border border-line bg-pearl", size === "sm" ? "p-0.5" : "p-0.5")}
    >
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity">
        <Minus aria-hidden className="h-4 w-4" />
      </button>
      <output aria-live="polite" className={clsx("min-w-8 text-center font-bold tabular-nums", size === "sm" ? "text-sm" : "text-base")}>
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        <Plus aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}
