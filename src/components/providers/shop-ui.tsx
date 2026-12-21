"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { ButterflyGlyph } from "@/components/motion/butterflies";

interface ShopUI {
  cartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  searchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  /** Announces a short status message to screen readers and shows a toast. */
  announce: (message: string) => void;
}

const ShopUIContext = createContext<ShopUI | null>(null);

export function useShopUI(): ShopUI {
  const ctx = useContext(ShopUIContext);
  if (!ctx) throw new Error("useShopUI must be used inside <ShopUIProvider>");
  return ctx;
}

export function ShopUIProvider({ children }: { children: ReactNode }) {
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);

  const announce = useCallback((message: string) => {
    const id = Date.now();
    setToast({ id, message });
    window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 3200);
  }, []);

  const value = useMemo<ShopUI>(
    () => ({
      cartOpen,
      openCart: () => {
        setSearchOpen(false);
        setCartOpen(true);
      },
      closeCart: () => setCartOpen(false),
      searchOpen,
      openSearch: () => {
        setCartOpen(false);
        setSearchOpen(true);
      },
      closeSearch: () => setSearchOpen(false),
      announce,
    }),
    [cartOpen, searchOpen, announce],
  );

  return (
    <ShopUIContext.Provider value={value}>
      {children}
      <div id="pw-flight-source" hidden>
        <ButterflyGlyph tone="berry" className="h-full w-full" />
      </div>
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex justify-center px-4 md:bottom-6"
      >
        {toast && (
          <p
            key={toast.id}
            className="enter-up pointer-events-auto rounded-full bg-espresso px-5 py-3 text-sm font-semibold text-white shadow-lift"
          >
            {toast.message}
          </p>
        )}
      </div>
    </ShopUIContext.Provider>
  );
}
