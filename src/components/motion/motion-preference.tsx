"use client";

import { MotionConfig } from "motion/react";
import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";

export type MotionMode = "full" | "reduced";

export const MOTION_STORAGE_KEY = "pw-motion";

/**
 * Runs in <head> before first paint. Uses the visitor's saved choice, else their
 * system prefers-reduced-motion setting. Kept tiny and dependency-free.
 */
export const motionInitScript = `(function(){var d=document.documentElement;try{var s=localStorage.getItem("${MOTION_STORAGE_KEY}");var m=s==="full"||s==="reduced"?s:(matchMedia("(prefers-reduced-motion: reduce)").matches?"reduced":"full");d.setAttribute("data-motion",m)}catch(e){d.setAttribute("data-motion","reduced")}})()`;

const listeners = new Set<() => void>();

function systemMode(): MotionMode {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full";
}

function storedMode(): MotionMode | null {
  try {
    const v = window.localStorage.getItem(MOTION_STORAGE_KEY);
    return v === "full" || v === "reduced" ? v : null;
  } catch {
    return null;
  }
}

function currentMode(): MotionMode {
  return storedMode() ?? systemMode();
}

function apply(mode: MotionMode) {
  document.documentElement.setAttribute("data-motion", mode);
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onChange = () => {
    if (!storedMode()) apply(systemMode());
  };
  mq.addEventListener("change", onChange);
  return () => {
    listeners.delete(listener);
    mq.removeEventListener("change", onChange);
  };
}

export function setMotionMode(mode: MotionMode) {
  try {
    window.localStorage.setItem(MOTION_STORAGE_KEY, mode);
  } catch {
    // Ignore: the choice still applies for this visit.
  }
  apply(mode);
}

export function useMotionMode(): MotionMode {
  return useSyncExternalStore(subscribe, currentMode, () => "reduced");
}

export function MotionPreferenceProvider({ children }: { children: ReactNode }) {
  const mode = useMotionMode();

  // Re-apply after React resets <html> attributes on the dev Strict Mode remount.
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-motion", mode);
  }, [mode]);

  return <MotionConfig reducedMotion={mode === "reduced" ? "always" : "never"}>{children}</MotionConfig>;
}
