"use client";

import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, Ruler, ShoppingBag } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import type { Variant } from "@/lib/catalog-types";
import { flyToBag } from "@/components/motion/cart-flight";
import { useShopUI } from "@/components/providers/shop-ui";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/primitives";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { Sheet } from "@/components/ui/sheet";
import { addToCart, MAX_QTY } from "@/lib/stores/cart-store";
import { WishlistButton } from "./wishlist-button";

export interface SizeGuideData {
  title: string;
  unit: string;
  note: string;
  columns: string[];
  rows: string[][];
}

const LOW_STOCK = 3;

export function ProductPurchase({
  slug,
  name,
  variants,
  sizeGuide,
}: {
  slug: string;
  name: string;
  variants: Variant[];
  sizeGuide: SizeGuideData | null;
}) {
  const router = useRouter();
  const { announce, openCart } = useShopUI();
  const addRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  const colours = useMemo(() => [...new Map(variants.map((v) => [v.colour.name, v.colour])).values()], [variants]);
  const sizes = useMemo(() => [...new Set(variants.map((v) => v.size).filter((s): s is string => s !== null))], [variants]);
  const hasSizes = sizes.length > 0;

  const firstInStock = variants.find((v) => v.stock > 0) ?? variants[0];
  const [colour, setColour] = useState(firstInStock.colour.name);
  const [size, setSize] = useState<string | null>(sizes.length === 1 ? sizes[0] : null);
  const [quantity, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const variantFor = (c: string, s: string | null) => variants.find((v) => v.colour.name === c && (hasSizes ? v.size === s : true));
  const selected = hasSizes ? (size ? variantFor(colour, size) : undefined) : variantFor(colour, null);
  const colourVariants = variants.filter((v) => v.colour.name === colour);
  const colourInStock = colourVariants.some((v) => v.stock > 0);
  const display = selected ?? colourVariants.reduce((a, b) => (b.pricePaise < a.pricePaise ? b : a), colourVariants[0]);
  const available = selected ? Math.min(selected.stock, MAX_QTY) : 0;
  const canBuy = !!selected && selected.stock > 0;

  function requireVariant(): Variant | null {
    if (hasSizes && !size) {
      setSizeError(true);
      document.getElementById(`${id}-sizes`)?.focus();
      return null;
    }
    if (!selected || selected.stock <= 0) return null;
    return selected;
  }

  function add(): Variant | null {
    const v = requireVariant();
    if (!v) return null;
    addToCart(v.sku, Math.min(quantity, v.stock));
    return v;
  }

  return (
    <div className="space-y-6">
      <Price pricePaise={display.pricePaise} mrpPaise={display.mrpPaise} size="lg" />

      {/* "As shown" marks products with a single look, so there is no colour to pick. */}
      {colours.length > 0 && !(colours.length === 1 && colours[0].name === "As shown") && (
        <fieldset>
          <legend className="mb-2 text-sm">
            <span className="font-bold">Colour:</span> {colour}
          </legend>
          <div className="flex flex-wrap gap-2">
            {colours.map((c) => {
              const inStock = variants.some((v) => v.colour.name === c.name && v.stock > 0);
              const on = c.name === colour;
              return (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${c.name}${inStock ? "" : " (sold out)"}`}
                  onClick={() => {
                    setColour(c.name);
                    setQty(1);
                  }}
                  className={clsx(
                    "relative inline-flex h-11 w-11 items-center justify-center rounded-full ring-offset-2 ring-offset-ivory transition",
                    on ? "ring-2 ring-berry" : "ring-1 ring-line hover:ring-berry/60",
                  )}
                >
                  <span className="h-8 w-8 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />
                  {!inStock && <span aria-hidden className="absolute h-px w-9 rotate-45 bg-espresso/70" />}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {hasSizes && (
        <fieldset>
          <div className="mb-2 flex items-center justify-between">
            <legend className="text-sm">
              <span className="font-bold">Size:</span> {size ?? "Choose a size"}
            </legend>
            {sizeGuide && (
              <button type="button" onClick={() => setGuideOpen(true)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-berry underline underline-offset-4">
                <Ruler aria-hidden className="h-4 w-4" /> Size guide
              </button>
            )}
          </div>
          <div id={`${id}-sizes`} tabIndex={-1} className="flex flex-wrap gap-2 outline-none" aria-describedby={sizeError ? `${id}-size-error` : undefined}>
            {sizes.map((s) => {
              const v = variantFor(colour, s);
              const out = !v || v.stock <= 0;
              const on = s === size;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  disabled={out}
                  aria-label={`${s}${out ? " (sold out)" : ""}`}
                  onClick={() => {
                    setSize(s);
                    setSizeError(false);
                    setQty(1);
                  }}
                  className={clsx(
                    "min-h-11 min-w-12 rounded-full border px-4 text-sm font-semibold transition-colors",
                    on && "border-berry bg-berry text-white",
                    !on && !out && "border-line bg-pearl hover:border-berry",
                    out && "cursor-not-allowed border-line bg-transparent text-muted line-through decoration-1",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
          {sizeError && (
            <p id={`${id}-size-error`} role="alert" className="mt-2 text-sm font-semibold text-cherry">
              Please choose a size.
            </p>
          )}
        </fieldset>
      )}

      <p className="flex items-center gap-2 text-sm font-semibold" aria-live="polite">
        {!colourInStock ? (
          <span className="text-cherry">Sold out in {colour}</span>
        ) : selected ? (
          selected.stock <= 0 ? (
            <span className="text-cherry">This option is sold out</span>
          ) : selected.stock <= LOW_STOCK ? (
            <span className="text-cherry">Only {selected.stock} left</span>
          ) : (
            <span className="flex items-center gap-1.5 text-espresso">
              <Check aria-hidden className="h-4 w-4 text-berry" /> In stock
            </span>
          )
        ) : (
          <span className="text-muted">Choose a size to see availability</span>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper label="Quantity" value={quantity} max={Math.max(1, available)} onChange={setQty} />
        <WishlistButton slug={slug} name={name} variant="inline" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          ref={addRef}
          size="lg"
          disabled={!colourInStock || (!!selected && !canBuy)}
          icon={<ShoppingBag aria-hidden className="h-4 w-4" />}
          onClick={() => {
            const v = add();
            if (!v) return;
            flyToBag(addRef.current);
            announce(`${name} added to your bag`);
          }}
        >
          {colourInStock ? "Add to bag" : "Sold out"}
        </Button>
        <Button
          size="lg"
          variant="secondary"
          disabled={!colourInStock || (!!selected && !canBuy)}
          onClick={() => {
            const v = add();
            if (!v) return;
            router.push("/checkout");
          }}
        >
          Buy now
        </Button>
      </div>
      <button type="button" onClick={openCart} className="text-sm font-semibold text-muted underline underline-offset-4 hover:text-berry">
        View bag
      </button>

      {sizeGuide && (
        <Sheet open={guideOpen} onClose={() => setGuideOpen(false)} title={sizeGuide.title} description={`Measurements in ${sizeGuide.unit}`}>
          <div className="space-y-4 p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line">
                    {sizeGuide.columns.map((c) => (
                      <th key={c} scope="col" className="py-2 pr-4 font-bold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sizeGuide.rows.map((r) => (
                    <tr key={r[0]} className="border-b border-line/60">
                      {r.map((cell, i) =>
                        i === 0 ? (
                          <th key={i} scope="row" className="py-2 pr-4 font-semibold">
                            {cell}
                          </th>
                        ) : (
                          <td key={i} className="py-2 pr-4 tabular-nums">
                            {cell}
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted">{sizeGuide.note}</p>
            <p className="text-xs text-muted">Sample measurements for demo products. Final measurements come with each real product.</p>
          </div>
        </Sheet>
      )}
    </div>
  );
}
