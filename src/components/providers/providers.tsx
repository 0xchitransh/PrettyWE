"use client";

import type { ReactNode } from "react";
import { MotionPreferenceProvider } from "@/components/motion/motion-preference";
import { ShopUIProvider } from "./shop-ui";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionPreferenceProvider>
      <ShopUIProvider>{children}</ShopUIProvider>
    </MotionPreferenceProvider>
  );
}
