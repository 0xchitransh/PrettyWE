"use client";
import clsx from "clsx";
import { useId, type ReactNode } from "react";
export const inputCls = "min-h-11 w-full rounded-xl border border-line bg-pearl px-3 text-base outline-none focus:border-berry";
export function Field({ label, children, className }: { label: string; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={clsx("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children(id)}
    </div>
  );
}
export function Notice({ tone, children }: { tone: "ok" | "bad"; children: ReactNode }) {
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={clsx("rounded-xl px-4 py-2 text-sm font-semibold", tone === "bad" ? "bg-cherry/10 text-cherry" : "bg-berry/10 text-berry")}>
      {children}
    </p>
  );
}
export const label = (s: string) => s.replace(/_/g, " ");
