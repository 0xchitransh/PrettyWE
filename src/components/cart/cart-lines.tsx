"use client";

import Link from "next/link";
import { AlertCircle, Trash2 } from "lucide-react";
import { AnimatePresence, LazyMotion, domAnimation, m } from "motion/react";
import type { PricedLine } from "@/server/services/catalog";
import { CatalogImage } from "@/components/product/catalog-image";
import { useShopUI } from "@/components/providers/shop-ui";
import { DemoTag } from "@/components/ui/primitives";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { changeVariant, removeFromCart, setQuantity } from "@/lib/stores/cart-store";
import { formatINR } from "@/lib/money";

export function CartLines({
  lines,
  onNavigate,
  allowVariantChange = false,
}: {
  lines: PricedLine[];
  onNavigate?: () => void;
  allowVariantChange?: boolean;
}) {
  const { announce } = useShopUI();
  return (
    <LazyMotion features={domAnimation} strict>
      <ul className="divide-y divide-line">
        <AnimatePresence initial={false}>
          {lines.map((line) => (
            <m.li
              key={line.sku}
              layout="position"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.22 }}
              className="flex gap-4 py-4"
            >
              <Link
                href={`/p/${line.productSlug}`}
                onNavigate={onNavigate}
                className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-soft bg-ivory-deep sm:w-24"
                tabIndex={-1}
                aria-hidden
              >
                <CatalogImage image={line.image} sizes="96px" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/p/${line.productSlug}`}
                      onNavigate={onNavigate}
                      className="line-clamp-2 font-semibold leading-snug hover:text-berry"
                    >
                      {line.productName}
                    </Link>
                    {!allowVariantChange && line.variantLabel && <p className="text-sm text-muted">{line.variantLabel}</p>}
                  </div>
                  <p className="shrink-0 font-bold tabular-nums">
                    {line.issue === "unavailable" ? "—" : formatINR(line.lineTotalPaise)}
                  </p>
                </div>

                {allowVariantChange && line.options.length > 0 && (
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="sr-only">Option for {line.productName}</span>
                    <select
                      value={line.sku}
                      onChange={(e) => {
                        changeVariant(line.sku, e.target.value);
                        announce("Bag updated");
                      }}
                      className="min-h-11 w-full max-w-60 rounded-full border border-line bg-pearl px-4 text-sm"
                    >
                      {line.options.map((o) => (
                        <option key={o.sku} value={o.sku} disabled={!o.inStock && o.sku !== line.sku}>
                          {o.label}
                          {!o.inStock ? " (sold out)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {line.issue && (
                  <p className="flex items-start gap-1.5 text-sm font-semibold text-cherry">
                    <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                    {line.issue === "unavailable"
                      ? "This option is sold out. Remove it or choose another option to check out."
                      : `Only ${line.available} left, so we've lowered the quantity.`}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  {line.issue === "unavailable" ? (
                    <span />
                  ) : (
                    <QuantityStepper
                      size="sm"
                      label={`Quantity for ${line.productName}`}
                      value={line.quantity}
                      max={line.available}
                      onChange={(q) => setQuantity(line.sku, q)}
                    />
                  )}
                  <div className="flex items-center gap-2">
                    {line.isDemo && <DemoTag />}
                    <button
                      type="button"
                      onClick={() => {
                        removeFromCart(line.sku);
                        announce(`${line.productName} removed from your bag`);
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted hover:bg-blush-soft hover:text-berry"
                    >
                      <Trash2 aria-hidden className="h-4 w-4" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </LazyMotion>
  );
}
